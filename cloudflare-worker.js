// lif-partnerships: serves the Netlify "Giving with LIF" page at lifund.org/partnerships (address bar stays lifund.org). Form posts pass through to Netlify, which stores them and sends the emails.
const ORIGIN = "https://lif-giving.netlify.app";
export default {
async fetch(request) {
const url = new URL(request.url);
if (!url.pathname.toLowerCase().startsWith("/partnerships")) return Response.redirect("https://www.livelihoodimpactfund.org", 302);
const headers = new Headers(request.headers);
headers.delete("host");
const init = { method: request.method, headers, redirect: "manual" };
if (request.method !== "GET" && request.method !== "HEAD") init.body = await request.arrayBuffer();
const upstream = await fetch(ORIGIN + "/" + url.search, init);
const response = new Response(upstream.body, upstream);
response.headers.delete("x-robots-tag");
return response;
}
};
