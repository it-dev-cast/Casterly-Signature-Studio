// Runs the real Outlook add-in script (launchevent.js) against a stand-in Office.js, so its
// behaviour can be tested without Outlook. Input (JSON on stdin):
//   { script, user: {email, name}, outlookDefault: true|false|null,
//     signatures: { "<email>": {status, html, mode, disable} }, composes: ["auto"|"button", ...],
//     storage: optional { key: value } already on the device (localStorage; kept across composes),
//     offline: optional true - Signature Studio can't be reached (fetch fails),
//     mobile: optional { platform: "Android"|"iOS", clientSignatureCheck: "missing"|"throws" } }
//   With `mobile`, the compose window behaves like Outlook on iOS/Android: the phone's own
//   signature is already in the body and isClientSignatureEnabledAsync isn't supported.
// Output (JSON on stdout): one result per compose window.
const vm = require("vm");

let input = "";
process.stdin.on("data", (d) => (input += d));
process.stdin.on("end", async () => {
  const cfg = JSON.parse(input);
  cfg.store = Object.assign({}, cfg.storage || {});  // this device's localStorage, shared by composes
  const results = [];
  for (const kind of cfg.composes) results.push(await compose(cfg, kind));
  process.stdout.write(JSON.stringify(results));
});

function compose(cfg, kind) {
  return new Promise((resolve) => {
    // A fresh compose window. If the user's own Outlook signature is enabled, Outlook has
    // already put it in the body - as it does in real Outlook.
    const mobile = cfg.mobile || null;
    const state = {
      signature: mobile ? "<p>PHONE OWN SIGNATURE</p>"
        : cfg.outlookDefault === true ? "<p>OUTLOOK OWN SIGNATURE</p>" : null,
      disabledClientSignature: false,
      notifications: [],
      reports: [],
      fetches: [],
      inserts: [],  // every signature put into this email, in order
    };
    const handlers = {};
    const item = {
      body: {
        setSignatureAsync(html, opts, cb) {
          state.signature = html; // documented: replaces an existing signature
          state.inserts.push(html);
          cb({ status: "succeeded" });
        },
      },
      isClientSignatureEnabledAsync(cb) {
        cb(cfg.outlookDefault === null ? { status: "failed" } : { status: "succeeded", value: cfg.outlookDefault });
      },
      disableClientSignatureAsync(cb) {
        state.disabledClientSignature = true; // would switch Outlook to "No signature"
        cb && cb({ status: "succeeded" });
      },
      notificationMessages: { replaceAsync: (key, msg) => state.notifications.push(msg.message) },
    };
    if (mobile && mobile.clientSignatureCheck === "missing") delete item.isClientSignatureEnabledAsync;
    if (mobile && mobile.clientSignatureCheck === "throws") {
      item.isClientSignatureEnabledAsync = () => { throw new Error("API not supported"); };
    }
    const Office = {
      context: {
        mailbox: { userProfile: { emailAddress: cfg.user.email, displayName: cfg.user.name }, item },
        diagnostics: { platform: mobile ? mobile.platform : "OfficeOnline", version: "test" },
      },
      CoercionType: { Html: "html" },
      MailboxEnums: { ItemNotificationMessageType: { InformationalMessage: "info" } },
      onReady() {},
      actions: { associate: (name, fn) => (handlers[name] = fn) },
    };
    const fetch = async (url) => {
      state.fetches.push(url);
      if (cfg.offline && url.includes("/api/outlook/signature")) throw new TypeError("Failed to fetch");
      if (url.includes("/api/outlook/report")) {
        state.reports.push(Object.fromEntries(new URL(url).searchParams));
        return { ok: true, status: 204, text: async () => "", headers: { get: () => null } };
      }
      const email = new URL(url).searchParams.get("email");
      const sig = cfg.signatures[email] || { status: 404, html: "", mode: null };
      return {
        ok: sig.status === 200,
        status: sig.status,
        text: async () => sig.html,
        headers: { get: (h) => ({ "x-casterly-signature-mode": sig.mode,
                                  "x-casterly-disable-client-signature": sig.disable })[h.toLowerCase()] || null },
      };
    };
    const localStorage = {
      getItem: (k) => (k in cfg.store ? cfg.store[k] : null),
      setItem: (k, v) => { cfg.store[k] = String(v); },
    };
    const context = vm.createContext({ Office, fetch, localStorage, console: { log() {} }, setTimeout, String, Error, URL });
    vm.runInContext(cfg.script, context);
    const name = kind === "button" ? "insertCasterlySignature" : "onNewMessageComposeHandler";
    handlers[name]({ completed: () => setTimeout(() => resolve(Object.assign(state, { storage: Object.assign({}, cfg.store) })), 50) });
  });
}
