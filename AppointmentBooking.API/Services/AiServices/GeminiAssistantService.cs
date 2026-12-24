using System.Text;
using System.Text.Json;
using AppointmentBooking.API.Context;
using AppointmentBooking.API.DTOS.AI;
using AppointmentBooking.API.Services.AppointmentServices;
using AppointmentBooking.API.Services.CatalogServices;
using Dapper;

namespace AppointmentBooking.API.Services.AiServices
{
    public class GeminiAssistantService : IAiAssistantService
    {
        private readonly DapperContext _context;
        private readonly IServiceCatalogService _catalogService;
        private readonly IAppointmentService _appointmentService;
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly IConfiguration _configuration;
        private readonly ILogger<GeminiAssistantService> _logger;

        private const string SystemPrompt = """
            You are an appointment discovery assistant.
            Help the customer find active services and available appointment slots using the provided tools.
            Never invent providers, services, prices, or time slots—always use tool results.
            Never claim a booking has been created; tell the customer to confirm their chosen slot via the booking endpoint.
            """;

        public GeminiAssistantService(
            DapperContext context,
            IServiceCatalogService catalogService,
            IAppointmentService appointmentService,
            IHttpClientFactory httpClientFactory,
            IConfiguration configuration,
            ILogger<GeminiAssistantService> logger)
        {
            _context = context;
            _catalogService = catalogService;
            _appointmentService = appointmentService;
            _httpClientFactory = httpClientFactory;
            _configuration = configuration;
            _logger = logger;
        }

        public async Task<(AiMessageResponse? Response, string? Error, int StatusCode)> SendMessageAsync(int userId, AiMessageRequest request)
        {
            using var connection = _context.CreateConnection();
            int conversationId;

            if (request.ConversationId.HasValue)
            {
                var ownerId = await connection.ExecuteScalarAsync<int?>(
                    "SELECT user_id FROM ai_conversations WHERE id = @Id LIMIT 1;",
                    new { Id = request.ConversationId.Value });

                if (!ownerId.HasValue)
                {
                    return (null, "Conversation not found.", StatusCodes.Status404NotFound);
                }

                if (ownerId.Value != userId)
                {
                    return (null, "You do not have permission to access this conversation.", StatusCodes.Status403Forbidden);
                }

                conversationId = request.ConversationId.Value;
            }
            else
            {
                var title = request.Message.Trim();
                if (title.Length > 100)
                {
                    title = title[..100];
                }

                conversationId = await connection.ExecuteScalarAsync<int>(
                    "INSERT INTO ai_conversations (user_id, title, created_at_utc, updated_at_utc) VALUES (@UserId, @Title, @Now, @Now) RETURNING id;",
                    new { UserId = userId, Title = title, Now = DateTime.UtcNow });
            }

            await InsertMessageAsync(connection, conversationId, "user", request.Message.Trim());

            // Read the most recent messages first, then restore chronological order
            // for Gemini, which expects oldest -> newest.
            var history = (await connection.QueryAsync<AiChatMessageDto>(
                "SELECT id, role, content, created_at_utc AS CreatedAtUtc FROM ai_messages WHERE conversation_id = @ConversationId ORDER BY created_at_utc DESC LIMIT 20;",
                new { ConversationId = conversationId })).ToList();

            history.Reverse();

            var suggestions = new List<AiSuggestedSlotDto>();
            var apiKey = _configuration["Gemini:ApiKey"];

            string reply;
            bool usedFallback;

            if (string.IsNullOrWhiteSpace(apiKey))
            {
                (reply, suggestions) = await BuildFallbackResponseAsync(request.Message);
                usedFallback = true;
            }
            else
            {
                var aiResult = await RunGeminiConversationAsync(apiKey, history, suggestions);
                if (aiResult is null)
                {
                    (reply, suggestions) = await BuildFallbackResponseAsync(request.Message);
                    usedFallback = true;
                }
                else
                {
                    reply = aiResult;
                    usedFallback = false;
                }
            }

            await InsertMessageAsync(connection, conversationId, "assistant", reply);
            await connection.ExecuteAsync(
                "UPDATE ai_conversations SET updated_at_utc = @Now WHERE id = @Id;",
                new { Now = DateTime.UtcNow, Id = conversationId });

            return (new AiMessageResponse
            {
                ConversationId = conversationId,
                Reply = reply,
                Suggestions = suggestions,
                UsedFallback = usedFallback
            }, null, StatusCodes.Status200OK);
        }

        public async Task<(AiConversationDto? Conversation, string? Error, int StatusCode)> GetConversationAsync(int userId, bool isAdmin, int conversationId)
        {
            using var connection = _context.CreateConnection();

            const string convSql = """
                SELECT id, user_id AS UserId, title, created_at_utc AS CreatedAtUtc, updated_at_utc AS UpdatedAtUtc
                FROM ai_conversations
                WHERE id = @Id
                LIMIT 1;
                """;

            var conv = await connection.QueryFirstOrDefaultAsync<AiConversationDto>(convSql, new { Id = conversationId });
            if (conv is null)
            {
                return (null, "Conversation not found.", StatusCodes.Status404NotFound);
            }

            if (!isAdmin && conv.UserId != userId)
            {
                return (null, "You do not have permission to view this conversation.", StatusCodes.Status403Forbidden);
            }

            const string msgSql = """
                SELECT id, role, content, created_at_utc AS CreatedAtUtc
                FROM ai_messages
                WHERE conversation_id = @Id
                ORDER BY created_at_utc ASC;
                """;

            conv.Messages = (await connection.QueryAsync<AiChatMessageDto>(msgSql, new { Id = conversationId })).ToList();
            return (conv, null, StatusCodes.Status200OK);
        }

        private async Task<string?> RunGeminiConversationAsync(string apiKey, List<AiChatMessageDto> history, List<AiSuggestedSlotDto> suggestions)
        {
            var model = _configuration["Gemini:Model"] ?? "gemini-3.5-flash-lite";
            var endpoint = $"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent";

            var client = _httpClientFactory.CreateClient();
            var contents = history.Select(msg => (object)new
            {
                role = msg.Role == "assistant" ? "model" : "user",
                parts = new object[] { new { text = msg.Content } }
            }).ToList();

            var tools = BuildToolDefinitions();

            try
            {
                for (var round = 0; round < 3; round++)
                {
                    var payload = JsonSerializer.Serialize(new
                    {
                        system_instruction = new
                        {
                            parts = new[] { new { text = SystemPrompt } }
                        },
                        contents,
                        tools,
                        generationConfig = new { temperature = 0.2 }
                    });

                    using var httpRequest = new HttpRequestMessage(HttpMethod.Post, endpoint)
                    {
                        Content = new StringContent(payload, Encoding.UTF8, "application/json")
                    };
                    httpRequest.Headers.Add("x-goog-api-key", apiKey);

                    using var response = await client.SendAsync(httpRequest);
                    if (!response.IsSuccessStatusCode)
                    {
                        var errBody = await response.Content.ReadAsStringAsync();
                        _logger.LogWarning("Gemini API returned {StatusCode}: {Body}", response.StatusCode, errBody);
                        return null;
                    }

                    using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
                    var candidateContent = doc.RootElement.GetProperty("candidates")[0].GetProperty("content");
                    var parts = candidateContent.GetProperty("parts");

                    var functionCalls = parts
                        .EnumerateArray()
                        .Where(p => p.TryGetProperty("functionCall", out _))
                        .Select(p => p.GetProperty("functionCall"))
                        .ToList();

                    if (functionCalls.Count > 0)
                    {
                        contents.Add(JsonSerializer.Deserialize<object>(candidateContent.GetRawText())!);

                        var responseParts = new List<object>();
                        foreach (var call in functionCalls)
                        {
                            var fnName = call.GetProperty("name").GetString() ?? string.Empty;
                            var argsJson = call.TryGetProperty("args", out var argsElem) ? argsElem.GetRawText() : "{}";
                            var resultJson = await ExecuteToolAsync(fnName, argsJson, suggestions);

                            responseParts.Add(new
                            {
                                functionResponse = new
                                {
                                    name = fnName,
                                    response = JsonSerializer.Deserialize<object>(resultJson)
                                }
                            });
                        }

                        contents.Add(new
                        {
                            role = "user",
                            parts = responseParts
                        });

                        continue;
                    }

                    var textReply = string.Join("\n", parts
                        .EnumerateArray()
                        .Where(p => p.TryGetProperty("text", out _))
                        .Select(p => p.GetProperty("text").GetString())
                        .Where(t => !string.IsNullOrWhiteSpace(t)));

                    return string.IsNullOrWhiteSpace(textReply)
                        ? "Here are the available options."
                        : textReply;
                }

                return "I found matching services and slots. Please select one and confirm your booking.";
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error calling Gemini assistant.");
                return null;
            }
        }

        private async Task<string> ExecuteToolAsync(string fnName, string argsJson, List<AiSuggestedSlotDto> suggestions)
        {
            using var args = JsonDocument.Parse(argsJson);
            var root = args.RootElement;

            if (fnName == "search_services")
            {
                var query = root.TryGetProperty("query", out var q) ? q.GetString() : null;
                var result = await _catalogService.GetServicesAsync(query, null, null, 1, 5);

                foreach (var svc in result.Items)
                {
                    suggestions.Add(new AiSuggestedSlotDto
                    {
                        ProviderProfileId = svc.ProviderProfileId,
                        ProviderDisplayName = svc.ProviderDisplayName,
                        ServiceId = svc.Id,
                        ServiceName = svc.Name,
                        DurationMinutes = svc.DurationMinutes,
                        Price = svc.Price
                    });
                }

                return JsonSerializer.Serialize(new { services = result.Items });
            }

            if (fnName == "get_available_slots")
            {
                var providerId = root.GetProperty("providerId").GetInt32();
                var serviceId = root.GetProperty("serviceId").GetInt32();
                var dateStr = root.GetProperty("date").GetString() ?? DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd");
                var date = DateOnly.Parse(dateStr);

                var (slots, error, _) = await _appointmentService.GetAvailableSlotsAsync(providerId, serviceId, date);
                if (slots is null)
                {
                    return JsonSerializer.Serialize(new { error });
                }

                var matchingSvc = suggestions.FirstOrDefault(s => s.ServiceId == serviceId);
                foreach (var slot in slots.Slots.Take(5))
                {
                    suggestions.Add(new AiSuggestedSlotDto
                    {
                        ProviderProfileId = providerId,
                        ProviderDisplayName = matchingSvc?.ProviderDisplayName ?? string.Empty,
                        ServiceId = serviceId,
                        ServiceName = matchingSvc?.ServiceName ?? string.Empty,
                        DurationMinutes = slots.DurationMinutes,
                        Price = matchingSvc?.Price,
                        StartAtUtc = slot.StartAtUtc,
                        EndAtUtc = slot.EndAtUtc
                    });
                }

                return JsonSerializer.Serialize(slots);
            }

            return JsonSerializer.Serialize(new { error = "Unknown tool." });
        }

        private async Task<(string Reply, List<AiSuggestedSlotDto> Suggestions)> BuildFallbackResponseAsync(string message)
        {
            var services = await _catalogService.GetServicesAsync(message, null, null, 1, 5);
            if (services.Items.Count == 0)
            {
                services = await _catalogService.GetServicesAsync(null, null, null, 1, 5);
            }

            var suggestions = services.Items.Select(s => new AiSuggestedSlotDto
            {
                ProviderProfileId = s.ProviderProfileId,
                ProviderDisplayName = s.ProviderDisplayName,
                ServiceId = s.Id,
                ServiceName = s.Name,
                DurationMinutes = s.DurationMinutes,
                Price = s.Price
            }).ToList();

            var reply = suggestions.Count > 0
                ? $"Here are {suggestions.Count} active service(s) matching your request. Check available slots via GET /api/v1/providers/{{id}}/available-slots and confirm your booking via POST /api/v1/appointments."
                : "No active services matched your request yet. Please browse GET /api/v1/services once providers publish services.";

            return (reply, suggestions);
        }

        private static object[] BuildToolDefinitions() =>
        [
            new
            {
                functionDeclarations = new object[]
                {
                    new
                    {
                        name = "search_services",
                        description = "Search active bookable services by keyword.",
                        parameters = new
                        {
                            type = "OBJECT",
                            properties = new
                            {
                                query = new { type = "STRING", description = "Keyword such as dental, haircut, consultation" }
                            }
                        }
                    },
                    new
                    {
                        name = "get_available_slots",
                        description = "Get available appointment slots for a provider and service on a given date (YYYY-MM-DD).",
                        parameters = new
                        {
                            type = "OBJECT",
                            properties = new
                            {
                                providerId = new { type = "INTEGER" },
                                serviceId = new { type = "INTEGER" },
                                date = new { type = "STRING", description = "Date in YYYY-MM-DD format" }
                            },
                            required = new[] { "providerId", "serviceId", "date" }
                        }
                    }
                }
            }
        ];

        private static Task InsertMessageAsync(System.Data.IDbConnection connection, int conversationId, string role, string content)
        {
            return connection.ExecuteAsync(
                "INSERT INTO ai_messages (conversation_id, role, content, created_at_utc) VALUES (@ConversationId, @Role, @Content, @Now);",
                new { ConversationId = conversationId, Role = role, Content = content, Now = DateTime.UtcNow });
        }
    }
}
