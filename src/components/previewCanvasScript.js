/**
 * Injected into preview iframe for Wix-style editing: select, move, resize, and receive property updates.
 */
export function getWixStyleScript() {
  return `
(function() {
  var selected = null;
  var overlay = null;
  var ndIdCounter = 0;

  function setIds(el) {
    if (!el || el.nodeType !== 1 || el === document.body || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
    if (!el.getAttribute('data-nd-id')) {
      el.setAttribute('data-nd-id', 'nd-' + (ndIdCounter++));
    }
    var i = 0, child;
    while ((child = el.children[i++])) setIds(child);
  }

  function serialize() { return document.documentElement.outerHTML; }

  function updateOverlay() {
    if (!overlay || !selected) return;
    var r = selected.getBoundingClientRect();
    var wrap = overlay.querySelector('[data-nd-outline]');
    wrap.style.left = r.left + 'px';
    wrap.style.top = r.top + 'px';
    wrap.style.width = r.width + 'px';
    wrap.style.height = r.height + 'px';
    var handles = overlay.querySelectorAll('[data-nd-handle]');
    var positions = ['nw','n','ne','e','se','s','sw','w'];
    positions.forEach(function(pos, i) {
      var h = handles[i];
      if (!h) return;
      var x = r.left + (pos.indexOf('e') >= 0 ? r.width : pos === 'n' || pos === 's' ? r.width/2 : 0);
      var y = r.top + (pos.indexOf('s') >= 0 ? r.height : pos === 'e' || pos === 'w' ? r.height/2 : 0);
      if (pos === 'n') { x = r.left + r.width/2; y = r.top; }
      if (pos === 's') { x = r.left + r.width/2; y = r.top + r.height; }
      if (pos === 'e') { x = r.left + r.width; y = r.top + r.height/2; }
      if (pos === 'w') { x = r.left; y = r.top + r.height/2; }
      if (pos === 'nw') { x = r.left; y = r.top; }
      if (pos === 'ne') { x = r.left + r.width; y = r.top; }
      if (pos === 'sw') { x = r.left; y = r.top + r.height; }
      if (pos === 'se') { x = r.left + r.width; y = r.top + r.height; }
      h.style.left = (x - 4) + 'px';
      h.style.top = (y - 4) + 'px';
    });
  }

  function select(el) {
    if (el === document.body || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
    selected = el;
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.setAttribute('data-nd-overlay', '1');
      overlay.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;pointer-events:none;z-index:9999;';
      var outline = document.createElement('div');
      outline.setAttribute('data-nd-outline', '1');
      outline.style.cssText = 'position:fixed;border:2px solid #22c55e;pointer-events:auto;box-sizing:border-box;';
      overlay.appendChild(outline);
      var positions = ['nw','n','ne','e','se','s','sw','w'];
      positions.forEach(function(pos) {
        var h = document.createElement('div');
        h.setAttribute('data-nd-handle', pos);
        h.style.cssText = 'position:fixed;width:8px;height:8px;background:#22c55e;border-radius:2px;pointer-events:auto;cursor:' + (pos.indexOf('n')>=0||pos.indexOf('s')>=0 ? 'ns' : '') + (pos.indexOf('e')>=0||pos.indexOf('w')>=0 ? 'ew' : '') + '-resize;';
        if (pos === 'n' || pos === 's') h.style.cursor = 'ns-resize';
        else if (pos === 'e' || pos === 'w') h.style.cursor = 'ew-resize';
        else h.style.cursor = pos === 'nw' || pos === 'se' ? 'nwse-resize' : 'nesw-resize';
        overlay.appendChild(h);
      });
      document.body.appendChild(overlay);
    }
    updateOverlay();
    var s = window.getComputedStyle(el);
    window.parent.postMessage({
      type: 'preview-element-selected',
      id: el.getAttribute('data-nd-id'),
      tagName: el.tagName.toLowerCase(),
      textContent: el.textContent ? el.textContent.slice(0, 200) : '',
      styles: {
        width: el.style.width || s.width,
        height: el.style.height || s.height,
        color: el.style.color || s.color,
        backgroundColor: el.style.backgroundColor || s.backgroundColor,
        fontSize: el.style.fontSize || s.fontSize,
        padding: el.style.padding || s.padding
      }
    }, '*');
  }

  function clearSelection() {
    selected = null;
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
  }

  var dragMode = null;
  var startX, startY, startLeft, startTop, startWidth, startHeight, handlePos;

  document.body.addEventListener('mousedown', function(e) {
    if (e.target.closest && e.target.closest('[data-nd-overlay]')) {
      e.preventDefault();
      if (e.target.getAttribute('data-nd-handle')) {
        handlePos = e.target.getAttribute('data-nd-handle');
        dragMode = 'resize';
        var r = selected.getBoundingClientRect();
        startX = e.clientX; startY = e.clientY;
        startWidth = r.width; startHeight = r.height;
        startLeft = parseFloat(selected.style.left) || 0;
        startTop = parseFloat(selected.style.top) || 0;
        if (!selected.style.position || selected.style.position === 'static') {
          selected.style.position = 'relative';
        }
      } else {
        dragMode = 'move';
        startX = e.clientX; startY = e.clientY;
        var s = selected.style;
        var scrollX = window.scrollX || document.documentElement.scrollLeft || 0;
        var scrollY = window.scrollY || document.documentElement.scrollTop || 0;
        if (!s.position || s.position === 'static') {
          s.position = 'absolute';
          var r = selected.getBoundingClientRect();
          startLeft = r.left + scrollX;
          startTop = r.top + scrollY;
          s.left = startLeft + 'px';
          s.top = startTop + 'px';
        } else {
          startLeft = parseFloat(s.left) || 0;
          startTop = parseFloat(s.top) || 0;
        }
      }
      return;
    }
    if (e.target === document.body || e.target.tagName === 'SCRIPT' || e.target.tagName === 'STYLE') return;
    e.preventDefault();
    dragMode = null;
    handlePos = null;
    select(e.target);
  });

  document.addEventListener('mousemove', function(e) {
    if (!selected) return;
    if (dragMode === 'move') {
      var newLeft = startLeft + e.clientX - startX;
      var newTop = startTop + e.clientY - startY;
      selected.style.position = 'absolute';
      selected.style.left = newLeft + 'px';
      selected.style.top = newTop + 'px';
      updateOverlay();
    } else if (dragMode === 'resize' && handlePos) {
      var dx = e.clientX - startX, dy = e.clientY - startY;
      var w = startWidth, h = startHeight;
      if (handlePos.indexOf('e') >= 0) w += dx;
      if (handlePos.indexOf('w') >= 0) { w -= dx; selected.style.left = (startLeft + dx) + 'px'; }
      if (handlePos.indexOf('s') >= 0) h += dy;
      if (handlePos.indexOf('n') >= 0) { h -= dy; selected.style.top = (startTop + dy) + 'px'; }
      if (w > 10) selected.style.width = w + 'px';
      if (h > 10) selected.style.height = h + 'px';
      updateOverlay();
    }
  });

  document.addEventListener('mouseup', function(e) {
    if (dragMode) {
      dragMode = null;
      handlePos = null;
      window.parent.postMessage({ type: 'preview-html-update', html: serialize() }, '*');
    }
  });

  document.addEventListener('scroll', updateOverlay, true);
  window.addEventListener('resize', updateOverlay);

  window.addEventListener('message', function(e) {
    if (!e.data || !e.data.type) return;
    if (e.data.type === 'preview-end-drag') {
      if (dragMode) {
        dragMode = null;
        handlePos = null;
        window.parent.postMessage({ type: 'preview-html-update', html: serialize() }, '*');
      }
      return;
    }
    if (e.data.type === 'preview-apply-property' && e.data.id && selected && selected.getAttribute('data-nd-id') === e.data.id) {
      var key = e.data.property, val = e.data.value;
      if (key === 'textContent') { selected.textContent = val; }
      else if (key === 'backgroundColor') { selected.style.backgroundColor = val; }
      else if (key in selected.style) { selected.style[key] = val; }
      updateOverlay();
      window.parent.postMessage({ type: 'preview-html-update', html: serialize() }, '*');
    }
  });

  if (document.body.style.position !== 'relative') document.body.style.position = 'relative';
  if (!document.body.style.minHeight) document.body.style.minHeight = '100vh';
  setIds(document.body);
})();
`
}
