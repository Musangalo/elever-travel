/* ============================================
   PDF INVOICE
   Builds a one-file PDF of a client invoice (or receipt, once paid) in the browser,
   with a clickable "Pay now" button that opens the client's invoice page.
   Used by bill.html (staff download it and attach it to the email) and invoice.html
   (the client can save a copy). Loads jsPDF from js/vendor/ only when first needed.

   EleverInvoicePDF.download({
     ref, title, clientName, currency, total, items: [{ name, qty, unitPrice }],
     createdAt, status, paidAt, confirmationCode,
     link   // the invoice page URL (invoice.html?ref=...&k=...): where "Pay now" goes
   })  -> Promise
   ============================================ */
(function () {
  var base = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/js\/invoice-pdf\.js.*$/, '') : '';
  })();
  var HEADER = base + 'assets/invoice-pdf-header.jpg?v=2';
  var LIB = base + 'js/vendor/jspdf.umd.min.js';

  var GOLD = [185, 139, 78], GOLD_BRIGHT = [245, 185, 66], DARK = [15, 30, 25],
      INK = [38, 33, 26], MUTED = [110, 102, 88], RULE = [224, 213, 192], GREEN = [47, 158, 91];

  var libPromise, headerPromise;
  function loadLib() {
    if (window.jspdf) return Promise.resolve(window.jspdf);
    if (!libPromise) {
      libPromise = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = LIB;
        s.onload = function () { window.jspdf ? resolve(window.jspdf) : reject(new Error('PDF tool did not load')); };
        s.onerror = function () { libPromise = null; reject(new Error('Could not load the PDF tool')); };
        document.head.appendChild(s);
      });
    }
    return libPromise;
  }
  function loadHeader() {
    if (!headerPromise) {
      headerPromise = fetch(HEADER).then(function (r) {
        if (!r.ok) throw new Error('header');
        return r.blob();
      }).then(function (b) {
        return new Promise(function (resolve) {
          var fr = new FileReader();
          fr.onload = function () { resolve(fr.result); };
          fr.onerror = function () { resolve(null); };
          fr.readAsDataURL(b);
        });
      }).catch(function () { headerPromise = null; return null; });
    }
    return headerPromise;
  }

  // The PDF's built-in fonts only cover Western European characters: swap the usual
  // typographic ones and drop anything else rather than printing garbage.
  function clean(s) {
    return String(s == null ? '' : s)
      .replace(/[‘’‛]/g, "'").replace(/[“”]/g, '"')
      .replace(/[–—]/g, '-').replace(/…/g, '...').replace(/ /g, ' ')
      .replace(/[^\x20-\x7E¡-ÿ]/g, '');
  }
  function money(currency, n) {
    var dp = currency === 'UGX' ? 0 : 2;
    return currency + ' ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  }
  function date(iso) {
    return iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  }

  function build(jspdf, header, inv) {
    var doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    var W = 210, H = 297, M = 18;
    var paid = inv.status === 'COMPLETED';
    var docType = paid ? 'RECEIPT' : 'INVOICE';
    var y;

    doc.setProperties({ title: 'Elever Travel ' + (paid ? 'receipt ' : 'invoice ') + inv.ref, author: 'Elever Travel Management Limited' });

    function footer() {
      doc.setDrawColor.apply(doc, RULE); doc.setLineWidth(0.3);
      doc.line(M, H - 20, W - M, H - 20);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, MUTED);
      doc.text('Elever Travel Management Limited  |  Plot 7, AHA Towers, Loudel Road, Nakasero, Kampala, Uganda', W / 2, H - 14, { align: 'center' });
      doc.text('info@elevertravel.com  |  +256 200 924 856  |  WhatsApp +256 740 748 155  |  elevertravel.com', W / 2, H - 9.5, { align: 'center' });
    }
    function newPage() { footer(); doc.addPage(); y = M + 4; }
    function need(h) { if (y + h > H - 28) newPage(); }

    // ---- header strip: the money picture, with the document type written over it
    var HH = W * 340 / 1200;   // 59.5 mm
    if (header) doc.addImage(header, 'JPEG', 0, 0, W, HH, 'hdr', 'FAST');
    else { doc.setFillColor.apply(doc, DARK); doc.rect(0, 0, W, HH, 'F'); }
    doc.setFont('times', 'normal'); doc.setFontSize(30); doc.setTextColor(255, 255, 255);
    doc.text(docType === 'RECEIPT' ? 'Receipt' : 'Invoice', M, HH - 12);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, GOLD_BRIGHT);
    doc.text(clean(inv.ref), M, HH - 6, { charSpace: 0.6 });

    // ---- who it's for, what it is, the key dates
    y = HH + 14;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, GOLD);
    doc.text('PREPARED FOR', M, y, { charSpace: 0.8 });
    doc.setFont('times', 'normal'); doc.setFontSize(19); doc.setTextColor.apply(doc, INK);
    doc.text(clean(inv.clientName), M, y + 8);
    if (inv.title) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor.apply(doc, MUTED);
      doc.text(doc.splitTextToSize(clean(inv.title), 100), M, y + 15);
    }

    var meta = [['Reference', inv.ref], ['Issued', date(inv.createdAt)]];
    if (paid) meta.push(['Paid on', date(inv.paidAt)]);
    if (paid && inv.confirmationCode) meta.push(['Confirmation', inv.confirmationCode]);
    var my = y + 7;   // below the status label
    meta.forEach(function (m) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor.apply(doc, MUTED);
      doc.text(m[0].toUpperCase(), W - M - 52, my, { charSpace: 0.6 });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, INK);
      doc.text(clean(m[1]), W - M - 52, my + 4.6);
      my += 11;
    });
    // status pill
    var label = paid ? 'PAID' : (inv.status === 'CANCELLED' ? 'CANCELLED' : 'AWAITING PAYMENT');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7);
    var pw = doc.getTextWidth(label) + 8;
    if (paid) { doc.setFillColor.apply(doc, GREEN); doc.rect(W - M - pw, HH + 6, pw, 6, 'F'); doc.setTextColor(255, 255, 255); }
    else { doc.setDrawColor.apply(doc, GOLD); doc.setLineWidth(0.35); doc.rect(W - M - pw, HH + 6, pw, 6, 'S'); doc.setTextColor.apply(doc, GOLD); }
    doc.text(label, W - M - pw / 2, HH + 10.1, { align: 'center' });

    y = Math.max(y + (inv.title ? 24 : 16), my) + 6;

    // ---- line items
    var cx = { desc: M, qty: 122, unit: 152, amt: W - M };
    function tableHead() {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor.apply(doc, MUTED);
      doc.text('DESCRIPTION', cx.desc, y, { charSpace: 0.6 });
      doc.text('QTY', cx.qty, y, { align: 'right' });
      doc.text('UNIT PRICE', cx.unit + 14, y, { align: 'right' });
      doc.text('AMOUNT', cx.amt, y, { align: 'right' });
      y += 3;
      doc.setDrawColor.apply(doc, GOLD); doc.setLineWidth(0.4); doc.line(M, y, W - M, y);
      y += 6.5;
    }
    tableHead();
    (inv.items || []).forEach(function (i) {
      var lines = doc.splitTextToSize(clean(i.name), 92);
      var rowH = Math.max(1, lines.length) * 4.8 + 4.5;
      if (y + rowH > H - 28) { newPage(); tableHead(); }
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor.apply(doc, INK);
      doc.text(lines, cx.desc, y);
      doc.setTextColor.apply(doc, MUTED);
      doc.text(String(i.qty), cx.qty, y, { align: 'right' });
      doc.text(money(inv.currency, i.unitPrice), cx.unit + 14, y, { align: 'right' });
      doc.setTextColor.apply(doc, INK);
      doc.text(money(inv.currency, i.unitPrice * i.qty), cx.amt, y, { align: 'right' });
      y += rowH - 4.5 + 1.5;
      doc.setDrawColor.apply(doc, RULE); doc.setLineWidth(0.2); doc.line(M, y, W - M, y);
      y += 6;
    });

    // ---- total
    need(20);
    y += 1;
    doc.setDrawColor.apply(doc, GOLD); doc.setLineWidth(0.8); doc.line(110, y - 4, W - M, y - 4);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor.apply(doc, MUTED);
    doc.text(paid ? 'TOTAL PAID' : 'TOTAL DUE', 112, y + 4, { charSpace: 0.7 });
    doc.setFont('times', 'bold'); doc.setFontSize(20); doc.setTextColor.apply(doc, INK);
    doc.text(money(inv.currency, inv.total), W - M, y + 5, { align: 'right' });
    y += 18;

    // ---- how to pay: a big clickable button + the link written out
    if (!paid && inv.status !== 'CANCELLED' && inv.link) {
      need(52);
      doc.setFillColor(247, 241, 230); doc.rect(M, y, W - 2 * M, 46, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, GOLD);
      doc.text('HOW TO PAY', M + 7, y + 9, { charSpace: 0.8 });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, INK);
      doc.text(doc.splitTextToSize('Click the button to open your invoice online and pay securely through Pesapal by Visa, Mastercard, MTN Mobile Money or Airtel Money.', 92), M + 7, y + 15.5);

      var bw = 58, bh = 13, bx = W - M - 7 - bw, by = y + 8;
      doc.setFillColor.apply(doc, GOLD); doc.rect(bx, by, bw, bh, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(255, 255, 255);
      doc.text('Pay ' + money(inv.currency, inv.total), bx + bw / 2, by + 8.3, { align: 'center' });
      doc.link(bx, by, bw, bh, { url: inv.link });

      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, MUTED);
      doc.text('Or copy this link into your browser:', M + 7, y + 34);
      doc.setTextColor.apply(doc, GOLD);
      var linkLines = doc.splitTextToSize(inv.link, W - 2 * M - 14);
      doc.text(linkLines, M + 7, y + 38.5);
      doc.link(M + 7, y + 35.5, W - 2 * M - 14, linkLines.length * 3.6, { url: inv.link });
      y += 54;
    } else if (paid) {
      need(20);
      doc.setFillColor(234, 245, 238); doc.rect(M, y, W - 2 * M, 16, 'F');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor.apply(doc, INK);
      doc.text('Thank you! We have received your payment. Our team will be in touch with the next steps for your trip.', M + 6, y + 9.5, { maxWidth: W - 2 * M - 12 });
      y += 24;
    }

    need(14);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, MUTED);
    doc.text('Questions about this ' + (paid ? 'receipt' : 'invoice') + '? WhatsApp us on +256 740 748 155 or email info@elevertravel.com, quoting ' + clean(inv.ref) + '.', M, y, { maxWidth: W - 2 * M });

    footer();
    return doc;
  }

  window.EleverInvoicePDF = {
    filename: function (inv) {
      return 'Elever-Travel-' + (inv.status === 'COMPLETED' ? 'Receipt-' : 'Invoice-') + String(inv.ref).replace(/[^A-Za-z0-9-]/g, '') + '.pdf';
    },
    build: function (inv) {
      return Promise.all([loadLib(), loadHeader()]).then(function (r) { return build(r[0], r[1], inv); });
    },
    download: function (inv) {
      var self = this;
      return this.build(inv).then(function (doc) { doc.save(self.filename(inv)); });
    }
  };
})();
