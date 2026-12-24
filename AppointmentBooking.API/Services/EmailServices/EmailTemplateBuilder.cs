using System.Net;
using AppointmentBooking.API.Services.EmailServices;

namespace AppointmentBooking.API.Services.EmailServices
{
    public sealed class AppointmentEmailInfo
    {
        public string RecipientName { get; set; } = "there";
        public string Subject { get; set; } = "Appointment update";
        public string Headline { get; set; } = "Appointment update";
        public string Intro { get; set; } = string.Empty;
        public string StatusLabel { get; set; } = "Pending";
        public string StatusTone { get; set; } = "neutral"; // positive | negative | warning | info | neutral
        public string? PublicReference { get; set; }
        public string? ServiceName { get; set; }
        public string? ProviderName { get; set; }
        public string? CustomerName { get; set; }
        public string? WhenLocal { get; set; }
        public int? DurationMinutes { get; set; }
        public decimal? Price { get; set; }
        public string? ActionLabel { get; set; }
        public string? ActionUrl { get; set; }
        public string? FooterNote { get; set; }
    }

    public static class EmailTemplateBuilder
    {
        private static readonly Dictionary<string, (string Bg, string Fg)> Tones = new()
        {
            ["positive"] = ("#dcfce7", "#166534"),
            ["negative"] = ("#fee2e2", "#991b1b"),
            ["warning"] = ("#fef3c7", "#92400e"),
            ["info"] = ("#e0e7ff", "#3730a3"),
            ["neutral"] = ("#eadfd5", "#322214")
        };

        public static (string PlainText, string Html) Build(AppointmentEmailInfo info)
        {
            var tone = Tones.TryGetValue(info.StatusTone, out var t) ? t : Tones["neutral"];
            var firstName = string.IsNullOrWhiteSpace(info.RecipientName)
                ? "there"
                : info.RecipientName.Trim().Split(' ', 2)[0];

            var rows = new List<(string Label, string Value)>();
            if (!string.IsNullOrWhiteSpace(info.PublicReference))
                rows.Add(("Reference", info.PublicReference));
            if (!string.IsNullOrWhiteSpace(info.ServiceName))
                rows.Add(("Service", info.ServiceName));
            if (!string.IsNullOrWhiteSpace(info.ProviderName))
                rows.Add(("Provider", info.ProviderName));
            if (!string.IsNullOrWhiteSpace(info.CustomerName))
                rows.Add(("Customer", info.CustomerName));
            if (!string.IsNullOrWhiteSpace(info.WhenLocal))
                rows.Add(("When", info.WhenLocal));
            if (info.DurationMinutes.HasValue)
                rows.Add(("Duration", $"{info.DurationMinutes.Value} minutes"));
            if (info.Price.HasValue)
                rows.Add(("Price", info.Price.Value == 0 ? "Free" : $"${info.Price.Value:N2}"));

            var plain = new System.Text.StringBuilder();
            plain.AppendLine($"Hi {firstName},");
            plain.AppendLine();
            plain.AppendLine(info.Intro);
            plain.AppendLine();
            plain.AppendLine($"Status: {info.StatusLabel}");
            foreach (var (label, value) in rows)
                plain.AppendLine($"{label}: {value}");
            if (!string.IsNullOrWhiteSpace(info.ActionUrl))
            {
                plain.AppendLine();
                plain.AppendLine($"{info.ActionLabel ?? "View details"}: {info.ActionUrl}");
            }
            plain.AppendLine();
            plain.AppendLine("— Appointly");
            if (!string.IsNullOrWhiteSpace(info.FooterNote))
                plain.AppendLine(info.FooterNote);

            var detailsHtml = string.Join("", rows.Select(r => $"""
                <tr>
                  <td style="padding:10px 16px;border-bottom:1px solid #f1e9e4;color:#705a49;font-size:13px;width:110px;">{Enc(r.Label)}</td>
                  <td style="padding:10px 16px;border-bottom:1px solid #f1e9e4;color:#1e1b1a;font-size:13px;font-weight:600;">{Enc(r.Value)}</td>
                </tr>
                """));

            var ctaHtml = !string.IsNullOrWhiteSpace(info.ActionUrl)
                ? $"""
                <tr>
                  <td style="padding:24px 16px 8px;text-align:center;">
                    <a href="{Enc(info.ActionUrl)}" style="display:inline-block;background:#322214;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:13px 28px;border-radius:999px;">{Enc(info.ActionLabel ?? "View details")} &rarr;</a>
                  </td>
                </tr>
                """
                : string.Empty;

            var html = $"""
                <!doctype html>
                <html lang="en">
                <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
                <body style="margin:0;padding:0;background:#fff8f5;font-family:'Segoe UI',Arial,sans-serif;color:#1e1b1a;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff8f5;padding:32px 12px;">
                    <tr>
                      <td align="center">
                        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #eee7e4;border-radius:20px;overflow:hidden;">
                          <tr>
                            <td style="background:#322214;padding:26px 32px;">
                              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                  <td style="color:#fff8f5;font-size:20px;font-weight:700;letter-spacing:-0.02em;">Appointly</td>
                                  <td align="right" style="color:#dec1ac;font-size:12px;font-weight:600;">Appointment Scheduling</td>
                                </tr>
                              </table>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:32px 32px 12px;">
                              <p style="margin:0 0 12px;font-size:14px;color:#4e453e;">Hi {Enc(firstName)},</p>
                              <span style="display:inline-block;background:{tone.Bg};color:{tone.Fg};font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;padding:6px 12px;border-radius:999px;">{Enc(info.StatusLabel)}</span>
                              <h1 style="margin:16px 0 8px;font-size:24px;line-height:1.25;color:#322214;">{Enc(info.Headline)}</h1>
                              <p style="margin:0;font-size:14px;line-height:1.6;color:#4e453e;">{Enc(info.Intro)}</p>
                            </td>
                          </tr>
                          {(rows.Count > 0 ? $"""
                          <tr>
                            <td style="padding:16px 28px 4px;">
                              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fcf8f5;border:1px solid #eee7e4;border-radius:14px;">
                                {detailsHtml}
                              </table>
                            </td>
                          </tr>
                          """ : string.Empty)}
                          {ctaHtml}
                          <tr>
                            <td style="padding:20px 32px 28px;text-align:center;border-top:1px solid #f1e9e4;margin-top:16px;">
                              <p style="margin:0;font-size:12px;line-height:1.6;color:#8a7a6b;">{Enc(info.FooterNote ?? "You're receiving this because you have an Appointly account.")}</p>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """;

            return (plain.ToString(), html);
        }

        private static string Enc(string? value) =>
            WebUtility.HtmlEncode(value ?? string.Empty);
    }
}
