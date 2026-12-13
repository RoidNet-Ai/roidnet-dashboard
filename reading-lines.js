(() => {
  const ar = /\p{Script=Arabic}/u;
  const lat = /\p{Script=Latin}/u;
  const skip = 'script,style,textarea,input,select,option,[contenteditable],.reading-lines';
  const root = document.body;
  const active = () => !document.querySelector('[data-space="agent2"].on');
  const split = text => text.split(/(\r?\n)/).flatMap(line => {
    if (!(ar.test(line) && lat.test(line))) return [line];
    const out = []; let part = '', last = null;
    for (const ch of line) {
      const next = ar.test(ch) ? 'rtl' : lat.test(ch) ? 'ltr' : null;
      if (next && last && next !== last) {
        const opening = part.match(/[([{“‘«]\s*$/u)?.[0] || '';
        out.push(opening ? part.slice(0, -opening.length) : part);
        part = opening;
      }
      part += ch;
      if (next) last = next;
    }
    if (part) out.push(part);
    return out;
  });
  function field(node) {
    if (!node.parentElement || node.parentElement.closest(skip)) return;
    const text = node.nodeValue;
    if (!(ar.test(text) && lat.test(text))) return;
    const pieces = split(text);
    if (!pieces.some(p => ar.test(p)) || !pieces.some(p => lat.test(p))) return;
    if (text.split('\n').every(line => !(ar.test(line) && lat.test(line)))) return;
    const holder = document.createElement('span');
    holder.className = 'reading-lines';
    for (const [i, piece] of pieces.entries()) {
      if (i && piece.trim() && pieces[i - 1].trim()) {
        const br = document.createElement('br');
        br.className = 'reading-line-break';
        holder.append(br);
      }
      const span = document.createElement('bdi');
      span.dir = ar.test(piece) ? 'rtl' : lat.test(piece) ? 'ltr' : 'auto';
      span.textContent = piece;
      holder.append(span);
    }
    node.replaceWith(holder);
  }
  function scan(n) {
    if (!active()) return;
    if (n.nodeType === Node.TEXT_NODE) { field(n); return; }
    if (!(n instanceof Element) || n.closest(skip)) return;
    const walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
    const pending = []; while (walker.nextNode()) pending.push(walker.currentNode);
    pending.forEach(field);
  }
  scan(root);
  new MutationObserver(records => {
    for (const r of records) {
      if (r.type === 'characterData') scan(r.target);
      else r.addedNodes.forEach(scan);
    }
  }).observe(root, {subtree:true, childList:true, characterData:true});
})();
