// Runs automatically each time Netlify Forms accepts a submission (spam is filtered out first).
// Sends two emails through Resend (https://resend.com):
//   1. a confirmation to the donor
//   2. a notification to the LIF team (TEAM_EMAILS)
// Nothing is sent until RESEND_API_KEY is set in Netlify. An email failure never loses the
// submission: it is always kept under Forms in the Netlify dashboard.

const FROM = process.env.FROM_EMAIL || "Livelihood Impact Fund <partnerships@lifund.org>";
const REPLY_TO = process.env.REPLY_TO_EMAIL || "partnerships@lifund.org";
const TEAM = (process.env.TEAM_EMAILS || "partnerships@lifund.org,jeremy@lifund.org")
  .split(",").map((s) => s.trim()).filter(Boolean);
const FORM_NAME = "lif-gift";

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
const firstName = (n) => String(n || "").trim().split(/\s+/)[0] || "there";
const isEmail = (s) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(String(s || ""));

async function send({ to, subject, html, text, replyTo, key }) {
  if (!process.env.RESEND_API_KEY) { console.log("RESEND_API_KEY not set; skipped", subject); return; }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ from: FROM, to, reply_to: replyTo, subject, html, text }),
  });
  if (!r.ok) console.error("email send failed", subject, r.status, (await r.text()).slice(0, 300));
}

function layout(title, bodyHtml) {
  return `<!doctype html><html><body style="margin:0;background:#f1f6f6;font-family:Helvetica,Arial,sans-serif;color:#18272b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f6f6;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:10px;overflow:hidden">
<tr><td style="background:#1a6f78;padding:20px 28px;color:#ffffff;font-size:19px;font-weight:bold">Livelihood Impact Fund</td></tr>
<tr><td style="padding:28px">
<h1 style="font-weight:bold;font-size:22px;margin:0 0 16px;color:#1a6f78">${title}</h1>
${bodyHtml}
</td></tr>
<tr><td style="padding:16px 28px;background:#f1f6f6;font-size:12px;line-height:1.5;color:#4d6166">Livelihood Impact Fund · <a href="mailto:${REPLY_TO}" style="color:#4d6166">${REPLY_TO}</a></td></tr>
</table></td></tr></table></body></html>`;
}
const p = (t) => `<p style="font-size:15px;line-height:1.6;margin:0 0 12px">${t}</p>`;
const table = (rows, total) => `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:16px 0;background:#f1f6f6;border-radius:8px">${rows
  .map((g) => `<tr><td style="padding:8px 14px;font-size:14px">${esc(g.name)}</td><td style="padding:8px 14px;font-size:14px;font-weight:bold;text-align:right;white-space:nowrap">${usd(g.amount)}</td></tr>`)
  .join("")}<tr><td style="padding:10px 14px;font-size:15px;font-weight:bold;border-top:1px solid #d6e3e4">Total</td><td style="padding:10px 14px;font-size:15px;font-weight:bold;text-align:right;border-top:1px solid #d6e3e4">${usd(total)}</td></tr></table>`;

export const handler = async (event) => {
  let payload;
  try { payload = JSON.parse(event.body).payload; } catch { return { statusCode: 400 }; }
  if (!payload || payload.form_name !== FORM_NAME) return { statusCode: 200 };

  const d = payload.data || {};
  const name = String(d.name || "").trim().slice(0, 120);
  const email = String(d.email || "").trim().slice(0, 200);
  const how = String(d.how || "Not sure yet").slice(0, 60);
  const note = String(d.note || "").trim().slice(0, 2000);
  let gifts = [];
  try {
    gifts = JSON.parse(d.gifts || "[]")
      .map((g) => ({ name: String(g.name || "").slice(0, 120), amount: Math.max(0, Math.round(Number(g.amount) || 0)) }))
      .filter((g) => g.name && g.amount > 0)
      .slice(0, 20);
  } catch { gifts = []; }
  const total = gifts.reduce((a, g) => a + g.amount, 0);
  const id = payload.id || payload.number || String(Date.now());

  // Donor confirmation
  if (isEmail(email) && gifts.length) {
    const html = layout("Thank you. We’ve received your gift details.",
      p(`Dear ${esc(firstName(name))},`)
      + p("Thank you for choosing to give with LIF. Here is what you told us:")
      + table(gifts, total)
      + p(`<b>How you plan to give:</b> ${esc(how)}`)
      + (note ? p(`<b>Your note:</b> ${esc(note).replace(/\n/g,"<br>")}`) : "")
      + p("<b>This isn’t a payment, and nothing has been charged.</b> Someone from our team will follow up by email with everything you need to complete your gift, including how to give from your donor-advised fund or by wire or check.")
      + p(`If anything above should change, just reply to this email or write to <a href="mailto:${REPLY_TO}" style="color:#1a6f78">${REPLY_TO}</a>.`)
      + p("With gratitude,<br>The Livelihood Impact Fund team"));
    const text = [
      `Dear ${firstName(name)},`, "",
      "Thank you for choosing to give with LIF. Here is what you told us:", "",
      ...gifts.map((g) => `${g.name}: ${usd(g.amount)}`), `Total: ${usd(total)}`, "",
      `How you plan to give: ${how}`, "",
      ...(note ? [`Your note: ${note}`, ""] : []),
      "This isn't a payment, and nothing has been charged. Someone from our team will follow up by email with everything you need to complete your gift, including how to give from your donor-advised fund or by wire or check.", "",
      `If anything should change, just reply to this email or write to ${REPLY_TO}.`, "",
      "With gratitude,", "The Livelihood Impact Fund team",
    ].join("\n");
    await send({ to: [email], replyTo: REPLY_TO, subject: `Your gift details for LIF (${usd(total)})`, html, text, key: `donor-${id}` });
  }

  // Team notification (reply goes straight to the donor)
  if (TEAM.length) {
    const html = layout(`New gift: ${esc(name || "Unknown")} · ${usd(total)}`,
      p(`<b>Name:</b> ${esc(name)}<br><b>Email:</b> <a href="mailto:${esc(email)}" style="color:#1a6f78">${esc(email)}</a><br><b>Planned method:</b> ${esc(how)}`)
      + (gifts.length ? table(gifts, total) : p("<i>No gift amounts were included.</i>"))
      + (note ? p(`<b>Note:</b> ${esc(note).replace(/\n/g,"<br>")}`) : "")
      + p(`Submitted ${esc(new Date(payload.created_at || Date.now()).toLocaleString("en-US", { timeZone: "America/New_York" }))} ET. ${isEmail(email) ? "The donor got a confirmation email." : "<b>No confirmation was sent: the donor's email looked invalid.</b>"} Reply to this email to write to them.`));
    const text = [
      `New gift through the LIF giving page`, "",
      `Name: ${name}`, `Email: ${email}`, `Planned method: ${how}`, "",
      ...gifts.map((g) => `${g.name}: ${usd(g.amount)}`), `Total: ${usd(total)}`,
      ...(note ? ["", `Note: ${note}`] : []),
    ].join("\n");
    await send({ to: TEAM, replyTo: isEmail(email) ? email : REPLY_TO, subject: `New gift via LIF giving page: ${name || "Unknown"} (${usd(total)})`, html, text, key: `team-${id}` });
  }

  return { statusCode: 200 };
};
