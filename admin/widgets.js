/* ================================================================
   Akdeniz Kebap – kompakte Tabellen im CMS
   Eigenes Widget "tabelle": eine Liste von Einträgen (Preiszeilen,
   Positionen, Kacheln, ...) als Tabelle mit einer Zeile pro Eintrag,
   statt jeden Eintrag als großen aufklappbaren Block.
   Die gespeicherten Daten sind genau dieselben wie beim list-Widget.

   Spalten kommen aus "fields" in config.yml. Unterstützt werden
   string, text, select, boolean und image. Optionale Extras pro Feld:
     spalte: "Kurzer Spaltentitel"   (sonst wird label genommen)
     breite: 2                       (relative Spaltenbreite, Standard 1)
   ================================================================ */
(function () {
  var CSS = [
    ".akt{width:100%;font-family:inherit}",
    ".akt-grid{display:grid;gap:6px 8px;align-items:center}",
    ".akt-head{font-size:12px;font-weight:600;color:#6b6257;padding:0 2px 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".akt input[type=text],.akt select{width:100%;min-width:0;box-sizing:border-box;height:38px;padding:0 8px;border:1px solid #dcd6cc;border-radius:6px;background:#fff;font:inherit;font-size:14px;color:#2a2a2a}",
    ".akt input[type=text]:focus,.akt select:focus{outline:none;border-color:#e8541f;box-shadow:0 0 0 2px rgba(232,84,31,.15)}",
    ".akt-check{display:flex;justify-content:center}",
    ".akt-check input{width:18px;height:18px;accent-color:#e8541f}",
    ".akt-img{display:flex;align-items:center;gap:6px;min-width:0}",
    ".akt-img img{width:38px;height:38px;object-fit:contain;border:1px solid #dcd6cc;border-radius:6px;background:#f6f1e8}",
    ".akt-img .akt-ph{width:38px;height:38px;border:1px dashed #cfc7ba;border-radius:6px;flex:none}",
    ".akt-btn{border:0;background:none;cursor:pointer;color:#8a8073;font-size:13px;padding:4px 6px;border-radius:5px;line-height:1}",
    ".akt-btn:hover{background:#f1ebe1;color:#2a2a2a}",
    ".akt-btn:disabled{opacity:.3;cursor:default;background:none}",
    ".akt-del{color:#c0533a}",
    ".akt-acts{display:flex;align-items:center;gap:0;white-space:nowrap}",
    ".akt-move{display:flex;flex-direction:column}",
    ".akt-move .akt-btn{padding:0 5px;font-size:10px}",
    ".akt-add{margin-top:8px;width:100%;height:36px;border:1px solid #dcd6cc;border-radius:6px;background:#fff;cursor:pointer;font:inherit;font-size:14px;color:#2a2a2a}",
    ".akt-add:hover{border-color:#e8541f;color:#e8541f}",
    ".akt-add:disabled{opacity:.4;cursor:default}",
    ".akt-empty{font-size:13px;color:#8a8073;padding:4px 2px}"
  ].join("\n");
  var style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  function optionsOf(f) {
    return (f.options || []).map(function (o) {
      return typeof o === "object" ? { value: String(o.value), label: o.label || o.value } : { value: String(o), label: String(o) };
    });
  }

  var uid = 0;

  var Control = createClass({
    getInitialState: function () { return { base: "akt-" + (++uid) + "-" + Date.now() }; },

    cols: function () {
      var fields = this.props.field.get("fields");
      return fields ? fields.toJS() : [];
    },
    rows: function () {
      var v = this.props.value;
      return v && v.toJS ? v.toJS() : (Array.isArray(v) ? v : []);
    },
    /* Immutable-Strukturen ohne eigenes Immutable bauen:
       leere Map/List aus der Feld-Konfiguration ableiten. */
    toImmutable: function (arr) {
      var emptyMap = this.props.field.clear();
      var emptyList = this.props.field.get("fields").clear();
      return emptyList.concat(arr.map(function (o) { return emptyMap.merge(o); }));
    },
    commit: function (arr) { this.props.onChange(this.toImmutable(arr)); },

    setCell: function (i, name, val) {
      var arr = this.rows();
      arr[i] = Object.assign({}, arr[i]);
      if (val === "" || val === undefined) delete arr[i][name]; else arr[i][name] = val;
      this.commit(arr);
    },
    addRow: function () {
      var row = {};
      this.cols().forEach(function (c) { if (c.default !== undefined) row[c.name] = c.default; });
      this.commit(this.rows().concat([row]));
    },
    delRow: function (i) {
      var arr = this.rows(); arr.splice(i, 1); this.commit(arr);
    },
    moveRow: function (i, d) {
      var arr = this.rows(), j = i + d;
      if (j < 0 || j >= arr.length) return;
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t; this.commit(arr);
    },

    /* Bild-Auswahl über die Mediathek von Decap (wie das image-Widget) */
    imgId: function (i, name) { return this.state.base + "-" + i + "-" + name; },
    openMedia: function (i, name, val) {
      this.props.onOpenMediaLibrary({
        controlID: this.imgId(i, name),
        forImage: true,
        value: val || "",
        allowMultiple: false,
        replaceIndex: undefined,
        config: undefined,
        field: this.props.field
      });
    },
    /* Decap rendert Widgets sonst nur neu, wenn sich der Wert ändert –
       für die Bildauswahl müssen wir auch mediaPaths/getAsset sehen. */
    shouldComponentUpdate: function (next) {
      var p = this.props;
      return next.value !== p.value || next.mediaPaths !== p.mediaPaths ||
        next.getAsset !== p.getAsset || next.classNameWrapper !== p.classNameWrapper;
    },
    componentDidUpdate: function () {
      var mp = this.props.mediaPaths;
      if (!mp || !mp.size) return;
      var self = this, rows = this.rows(), changed = false, done = [];
      rows.forEach(function (r, i) {
        self.cols().forEach(function (c) {
          if (c.widget !== "image") return;
          var id = self.imgId(i, c.name), p = mp.get(id);
          if (p && typeof p === "string") {
            if (p !== r[c.name]) { r[c.name] = p; changed = true; }
            done.push(id);
          }
        });
      });
      if (changed) this.commit(rows);
      else done.forEach(function (id) { self.props.onRemoveInsertedMedia(id); });
    },

    cell: function (c, r, i) {
      var self = this, v = r[c.name];
      var w = c.widget || "string";
      if (w === "boolean") {
        return h("div", { className: "akt-check" },
          h("input", { type: "checkbox", checked: !!v, title: c.label, onChange: function (e) { self.setCell(i, c.name, e.target.checked); } }));
      }
      if (w === "select") {
        var opts = optionsOf(c);
        return h("select", { value: v == null ? "" : String(v), title: c.label, onChange: function (e) { self.setCell(i, c.name, e.target.value); } },
          [h("option", { key: "", value: "" }, c.required === false ? "–" : "bitte wählen")].concat(
            opts.map(function (o) { return h("option", { key: o.value, value: o.value }, o.label); })));
      }
      if (w === "image") {
        var src = null;
        if (v) { try { var a = self.props.getAsset(v, self.props.field); src = a && a.toString(); } catch (e) { src = null; } }
        return h("div", { className: "akt-img" },
          src ? h("img", { src: src, alt: "" }) : h("span", { className: "akt-ph" }),
          h("button", { type: "button", className: "akt-btn", onClick: function () { self.openMedia(i, c.name, v); } }, v ? "ändern" : "Bild"),
          v ? h("button", { type: "button", className: "akt-btn akt-del", title: "Bild entfernen", onClick: function () { self.setCell(i, c.name, ""); } }, "✕") : null);
      }
      return h("input", {
        type: "text", value: v == null ? "" : String(v), title: c.hint || c.label,
        placeholder: c.placeholder || "",
        onChange: function (e) { self.setCell(i, c.name, e.target.value); }
      });
    },

    render: function () {
      var self = this, cols = this.cols(), rows = this.rows();
      var max = this.props.field.get("max");
      var tpl = cols.map(function (c) {
        if (c.widget === "boolean") return "56px";
        if (c.widget === "image") return "150px";
        return "minmax(" + (c.widget === "select" ? 120 : 76) + "px," + (c.breite || 1) + "fr)";
      }).concat(["74px"]).join(" ");

      var children = cols.map(function (c) {
        return h("div", { key: "h-" + c.name, className: "akt-head", title: c.hint || c.label }, c.spalte || c.label);
      }).concat([h("div", { key: "h-acts" })]);

      rows.forEach(function (r, i) {
        cols.forEach(function (c) { children.push(h("div", { key: i + "-" + c.name, style: { minWidth: 0 } }, self.cell(c, r, i))); });
        children.push(h("div", { key: i + "-acts", className: "akt-acts" },
          h("div", { className: "akt-move" },
            h("button", { type: "button", className: "akt-btn", title: "nach oben", disabled: i === 0, onClick: function () { self.moveRow(i, -1); } }, "▲"),
            h("button", { type: "button", className: "akt-btn", title: "nach unten", disabled: i === rows.length - 1, onClick: function () { self.moveRow(i, 1); } }, "▼")),
          h("button", { type: "button", className: "akt-btn akt-del", title: "Zeile löschen", onClick: function () { self.delRow(i); } }, "✕")));
      });

      return h("div", { className: "akt " + (this.props.classNameWrapper || "") , style: { padding: "12px" } },
        rows.length ? h("div", { className: "akt-grid", style: { gridTemplateColumns: tpl } }, children)
          : h("div", { className: "akt-empty" }, "Noch keine Einträge."),
        h("button", { type: "button", className: "akt-add", disabled: !!(max && rows.length >= max), onClick: this.addRow },
          "+ " + (this.props.field.get("label_singular") || "Zeile")));
    }
  });

  var Preview = createClass({ render: function () { return h("div", null); } });

  CMS.registerWidget("tabelle", Control, Preview);
})();
