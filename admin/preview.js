/* ================================================================
   Akdeniz Kebap – Live-Vorschau im CMS
   Statt der rohen Feldliste zeigt die Vorschau die echte Speisekarte
   (Seite 1 und Seite 2 im 16:9-Format), gebaut von menu.js/menu.css.
   Die Seiten laufen in iframes mit ?cms-preview und bekommen die
   aktuellen Editor-Daten per postMessage.
   ================================================================ */
(function () {
  var PAGES = {
    findorff: ["/findorff/index.html", "/findorff/seite-2.html"],
    stuhr:    ["/stuhr/index.html",    "/stuhr/seite-2.html"],
    menu:     ["/seite-1.html",        "/seite-2.html"]
  };

  /* Frisch hochgeladene (noch nicht gespeicherte) Bilder liegen nur im
     Browser -> deren blob:-Adresse an die Vorschau weitergeben. */
  function withAssets(value, getAsset) {
    if (Array.isArray(value)) return value.map(function (v) { return withAssets(v, getAsset); });
    if (value && typeof value === "object") {
      var out = {};
      Object.keys(value).forEach(function (k) { out[k] = withAssets(value[k], getAsset); });
      return out;
    }
    if (typeof value === "string" && /^img\//.test(value)) {
      try {
        var a = getAsset(value);
        var url = a && a.toString();
        if (url && /^blob:/.test(url)) return url;
      } catch (e) {}
    }
    return value;
  }

  function makeTemplate(key) {
    return createClass({
      send: function () {
        var data = withAssets(this.props.entry.get("data").toJS(), this.props.getAsset);
        this.frames.forEach(function (f) {
          if (f && f.contentWindow) f.contentWindow.postMessage({ type: "akdeniz-preview", data: data }, window.location.origin);
        });
      },
      componentDidMount: function () {
        var self = this;
        this.onMsg = function (e) { if (e.data && e.data.type === "akdeniz-preview-ready") self.send(); };
        window.addEventListener("message", this.onMsg);
      },
      componentWillUnmount: function () { window.removeEventListener("message", this.onMsg); },
      componentDidUpdate: function () { this.send(); },
      render: function () {
        var self = this;
        if (!this.frames) this.frames = [];
        return h("div", { style: { padding: "12px", background: "#e9e2d4", minHeight: "100vh", fontFamily: "system-ui, sans-serif" } },
          PAGES[key].map(function (url, i) {
            return h("div", { key: url, style: { marginBottom: "16px" } },
              h("div", { style: { fontSize: "13px", fontWeight: 600, color: "#4a4034", margin: "0 0 6px" } }, "Seite " + (i + 1)),
              h("div", { style: { position: "relative", width: "100%", aspectRatio: "16 / 9", boxShadow: "0 2px 10px rgba(0,0,0,.18)", background: "#F7EAD2" } },
                h("iframe", {
                  src: url + "?cms-preview",
                  title: "Vorschau Seite " + (i + 1),
                  ref: function (el) { self.frames[i] = el; },
                  onLoad: function () { self.send(); },
                  style: { position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }
                })
              )
            );
          })
        );
      }
    });
  }

  Object.keys(PAGES).forEach(function (key) {
    CMS.registerPreviewTemplate(key, makeTemplate(key));
  });
})();
