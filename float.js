(() => {
  'use strict';

  const COLORS = ['#FFF2A8', '#FFD9C9', '#D9EFDD', '#D9E9FF', '#E9DFFC', '#FFFFFF', '#F4D9EB'];
  const id = new URLSearchParams(location.search).get('id');
  const shell = document.querySelector('#floatShell');
  const root = document.querySelector('#floatCard');
  const storage = window.edgeNoteStorage;
  const data = storage?.load?.() || { notes: [], settings: { edge: 'right' } };
  const note = data.notes.find(item => item.id === id);
  let edge = 'right';
  let docked = false;
  let dragging = false;
  let sourceMode = false;
  let timer;

  const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const safeColor = value => /^#[0-9a-f]{6}$/i.test(value) ? value : '#FFF2A8';
  const pinSvg = '<svg viewBox="0 0 24 24"><path d="m16 3 5 5-4 1-4 4-1 5-2-2-5 5 4-7-2-2 5-1 4-4z"/></svg>';
  const closeSvg = '<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  const paletteSvg = '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.4-3.4 1.5 1.5 0 0 1 1.1-2.6H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z"/><path d="M7.5 12h.01M10 7.5h.01M15 7.5h.01M17 12h.01"/></svg>';
  const lockSvg = '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/></svg>';
  const unlockSvg = '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2M12 14v3"/></svg>';
  const leftSvg = '<svg viewBox="0 0 24 24"><path d="m14 5-7 7 7 7"/></svg>';
  const rightSvg = '<svg viewBox="0 0 24 24"><path d="m10 5 7 7-7 7"/></svg>';

  function save() {
    note.updatedAt = Date.now();
    clearTimeout(timer);
    timer = setTimeout(() => {
      data.notes = data.notes.map(item => item.id === note.id ? note : item);
      data.settings = { ...data.settings, edge };
      storage?.save?.(data);
    }, 60);
  }

  function render() {
    if (!note) { root.textContent = '找不到这张便签'; return; }
    shell.style.setProperty('--edge-color', safeColor(note.color));
    updateEdgeTab();
    root.innerHTML = `<article class="note ${sourceMode ? 'source-only' : ''}" style="--color:${safeColor(note.color)};--opacity:${Math.min(1, Math.max(.35, Number(note.opacity) || .9))}">
      <header class="top"><span>悬浮便签 · 自动保存</span><div class="top-actions">
        <button class="btn dock-arrow" data-edge="left" data-tip="收起到屏幕左侧" aria-label="收起到屏幕左侧">${leftSvg}<span class="button-tip">收起到屏幕左侧</span></button>
        <button class="btn dock-arrow" data-edge="right" data-tip="收起到屏幕右侧" aria-label="收起到屏幕右侧">${rightSvg}<span class="button-tip">收起到屏幕右侧</span></button>
        <button class="btn ${note.locked ? 'active' : ''}" id="lock" data-tip="${note.locked ? '解除禁止编辑' : '禁止编辑'}" aria-label="${note.locked ? '解除禁止编辑' : '禁止编辑'}">${note.locked ? lockSvg : unlockSvg}<span class="button-tip">${note.locked ? '解除禁止编辑' : '禁止编辑'}</span></button>
        <button class="btn ${note.alwaysOnTop ? 'active' : ''}" id="pin" data-tip="${note.alwaysOnTop ? '取消固定在最前面' : '固定在所有窗口最前面'}" aria-label="${note.alwaysOnTop ? '取消固定在最前面' : '固定在所有窗口最前面'}">${pinSvg}<span class="button-tip">${note.alwaysOnTop ? '取消固定在最前面' : '固定在所有窗口最前面'}</span></button>
        <button class="btn" id="close" data-tip="返回便签主页" aria-label="返回便签主页">${closeSvg}<span class="button-tip">返回便签主页</span></button>
      </div></header>
      <input class="title" id="title" maxlength="100" placeholder="标题" value="${esc(note.title || '')}" ${note.locked ? 'readonly' : ''}>
      <div class="md-toolbar" role="toolbar" aria-label="Markdown 格式" ${note.locked ? 'hidden' : ''}>
        <button data-command="bold" title="加粗"><b>B</b></button><button data-command="italic" title="斜体"><i>I</i></button>
        <button data-command="strike" title="删除线">S̶</button><button data-command="heading" title="标题">H</button>
        <button data-command="quote" title="引用">❞</button><button data-command="ul" title="无序列表">•≡</button>
        <button data-command="ol" title="有序列表">1≡</button><button data-command="tasklist" title="任务列表">☑</button><button data-command="code" title="行内代码">&lt;/&gt;</button>
        <button data-command="codeblock" title="代码块">▤</button><button data-command="link" title="链接">↗</button>
        <button type="button" id="modeToggle" class="mode-toggle" title="${sourceMode ? '切换实时渲染模式' : '切换源码模式'}">${sourceMode ? '实时' : '源码'}</button>
      </div>
      <div class="md-editor" id="editor" contenteditable="${!note.locked}" role="textbox" aria-multiline="true" aria-label="便签内容" data-placeholder="输入内容，支持 Markdown 格式…"></div>
      <textarea class="md-source" id="sourceEditor" aria-label="Markdown 源码" placeholder="输入 Markdown 源码…" ${note.locked ? 'readonly' : ''} hidden></textarea>
      <section class="controls"><div class="swatches">${COLORS.map(color => `<button class="swatch ${safeColor(note.color).toUpperCase() === color ? 'on' : ''}" data-color="${color}" style="background:${color}" aria-label="背景颜色"></button>`).join('')}
        <label class="custom-color" title="自定义背景颜色">${paletteSvg}<input class="color" id="color" type="color" value="${safeColor(note.color)}" aria-label="自定义背景颜色"></label></div>
        <label class="opacity"><span>透明度</span><input id="opacity" type="range" min=".35" max="1" step=".01" value="${Math.min(1, Math.max(.35, Number(note.opacity) || .9))}"><span class="percent" id="percent">${Math.round((Number(note.opacity) || .9) * 100)}%</span></label>
      </section></article>`;

    const title = root.querySelector('#title');
    const editor = root.querySelector('#editor');
    const sourceEditor = root.querySelector('#sourceEditor');
    const modeToggle = root.querySelector('#modeToggle');
    editor.innerHTML = renderMarkdown(note.text || '');
    sourceEditor.value = note.text || '';
    if (sourceMode) {
      editor.hidden = true;
      sourceEditor.hidden = false;
      root.querySelectorAll('.md-toolbar [data-command]').forEach(button => { button.hidden = true; });
    }
    title.addEventListener('input', () => { note.title = title.value; save(); });
    editor.addEventListener('input', event => syncEditor(editor, event));
    editor.addEventListener('compositionend', event => syncEditor(editor, event));
    editor.addEventListener('change', event => { if (event.target.matches('input[type="checkbox"]')) syncEditor(editor, event); });
    editor.addEventListener('beforeinput', event => {
      if (event.inputType === 'insertText' && event.data === ' ' && !event.isComposing && handleShortcutSpace(editor)) {
        event.preventDefault();
        return;
      }
      if (event.inputType !== 'insertParagraph') return;
      if (convertHorizontalRule(editor)) { event.preventDefault(); return; }
      if (exitEmptyTaskItem(editor)) event.preventDefault();
    });
    editor.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const item = closestListItem(window.getSelection()?.anchorNode, editor);
      event.preventDefault();
      if (item) {
        if (event.shiftKey) outdentListItem(item);
        else indentListItem(item);
      } else insertTextAtSelection('  ');
      syncEditor(editor, event);
    });
    sourceEditor.addEventListener('input', () => { note.text = sourceEditor.value; save(); });
    modeToggle.addEventListener('mousedown', event => event.preventDefault());
    modeToggle.addEventListener('click', () => {
      if (sourceMode) {
        note.text = sourceEditor.value;
        editor.innerHTML = renderMarkdown(note.text);
        sourceEditor.hidden = true;
        editor.hidden = false;
        root.querySelectorAll('.md-toolbar [data-command]').forEach(button => { button.hidden = false; });
        modeToggle.textContent = '源码';
        modeToggle.title = '切换源码模式';
        sourceMode = false;
      } else {
        note.text = htmlToMarkdown(editor);
        sourceEditor.value = note.text;
        editor.hidden = true;
        sourceEditor.hidden = false;
        root.querySelectorAll('.md-toolbar [data-command]').forEach(button => { button.hidden = true; });
        modeToggle.textContent = '实时';
        modeToggle.title = '切换实时渲染模式';
        sourceMode = true;
      }
      save();
      (sourceMode ? sourceEditor : editor).focus();
    });
    root.querySelectorAll('.md-toolbar [data-command]').forEach(button => {
      button.addEventListener('mousedown', event => event.preventDefault());
      button.addEventListener('click', () => applyMarkdownCommand(editor, button.dataset.command));
    });
    root.querySelector('#lock').onclick = () => { note.locked = !note.locked; save(); render(); };
    root.querySelector('#pin').onclick = () => { note.alwaysOnTop = !note.alwaysOnTop; save(); window.edgeNoteBridge?.control({ id, action: 'always-on-top', enabled: note.alwaysOnTop }); render(); };
    root.querySelector('#close').onclick = () => window.edgeNoteBridge?.control({ id, action: 'return-home' });
    root.querySelectorAll('[data-color]').forEach(button => button.onclick = () => { note.color = button.dataset.color; save(); render(); });
    root.querySelector('#color').oninput = event => { note.color = event.target.value.toUpperCase(); save(); render(); };
    const opacity = root.querySelector('#opacity');
    opacity.oninput = () => { note.opacity = Number(opacity.value); root.querySelector('.note').style.setProperty('--opacity', note.opacity); root.querySelector('#percent').textContent = `${Math.round(note.opacity * 100)}%`; save(); };
    root.querySelectorAll('[data-edge]').forEach(button => button.onclick = () => {
      edge = button.dataset.edge; docked = true; shell.classList.add('collapsed');
      shell.classList.toggle('edge-left', edge === 'left'); shell.classList.toggle('edge-right', edge === 'right');
      window.edgeNoteBridge?.control({ id, action: 'dock-collapse', edge });
    });
  }

  function applyMarkdownCommand(editor, command) {
    const selection = window.getSelection();
    const savedRange = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
    editor.focus();
    if (savedRange && editor.contains(savedRange.commonAncestorContainer)) {
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }
    const commands = { ul: ['insertUnorderedList'], ol: ['insertOrderedList'], heading: ['formatBlock', 'h2'], quote: ['formatBlock', 'blockquote'], codeblock: ['formatBlock', 'pre'] };
    if (['bold', 'italic', 'strike', 'code'].includes(command)) toggleInlineFormat(editor, command);
    else if (command === 'tasklist') toggleTaskList(editor);
    else if (command === 'link') {
      const url = prompt('输入链接地址（https://）');
      if (url && /^https?:\/\//i.test(url)) document.execCommand('createLink', false, url);
    } else if (commands[command]) {
      const [name, value] = commands[command];
      if (value) document.execCommand(name, false, value);
      else document.execCommand(name);
    }
    syncEditor(editor, { isComposing: false });
  }

  function toggleTaskList(editor) {
    const selection = window.getSelection();
    const node = selection?.anchorNode;
    const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
    let item = element?.closest('li');
    let list = item?.parentElement;
    if (!item) {
      document.execCommand('insertUnorderedList');
      const newNode = window.getSelection()?.anchorNode;
      const newElement = newNode?.nodeType === Node.ELEMENT_NODE ? newNode : newNode?.parentElement;
      item = newElement?.closest('li');
      list = item?.parentElement;
    }
    if (!item || !list || !editor.contains(item)) return;
    const existing = [...item.children].find(child => child.matches('input[type="checkbox"]'));
    if (existing) {
      existing.remove();
      if (!list.querySelector('input[type="checkbox"]')) list.classList.remove('task-list');
    } else {
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.contentEditable = 'false';
      item.insertBefore(document.createTextNode(' '), item.firstChild);
      item.insertBefore(checkbox, item.firstChild);
      list.classList.add('task-list');
    }
  }

  function exitEmptyTaskItem(editor) {
    const selection = window.getSelection();
    const anchor = selection?.anchorNode;
    const element = anchor?.nodeType === Node.ELEMENT_NODE ? anchor : anchor?.parentElement;
    const item = element?.closest('li');
    const list = item?.parentElement;
    if (!item || !list?.classList.contains('task-list') || !editor.contains(item)) return false;
    const text = [...item.childNodes].filter(child => !(child.nodeType === Node.ELEMENT_NODE && child.matches('input[type="checkbox"]'))).map(child => child.textContent || '').join('').trim();
    if (text) return false;
    const paragraph = document.createElement('p');
    paragraph.append(document.createElement('br'));
    const parent = list.parentNode;
    const items = [...list.children];
    const position = items.indexOf(item);
    const beforeItems = items.slice(0, position);
    const afterItems = items.slice(position + 1);
    const fragments = [];
    if (beforeItems.length) {
      const beforeList = list.cloneNode(false);
      beforeItems.forEach(row => beforeList.append(row));
      fragments.push(beforeList);
    }
    fragments.push(paragraph);
    if (afterItems.length) {
      const afterList = list.cloneNode(false);
      afterItems.forEach(row => afterList.append(row));
      fragments.push(afterList);
    }
    fragments.forEach(fragment => parent.insertBefore(fragment, list));
    list.remove();
    const range = document.createRange();
    range.setStart(paragraph, 0);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    note.text = htmlToMarkdown(editor);
    save();
    return true;
  }

  function toggleInlineFormat(editor, command) {
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed || !editor.contains(selection.anchorNode) || !editor.contains(selection.focusNode)) return;
    const tags = { bold: ['strong', 'b'], italic: ['em', 'i'], strike: ['del', 's', 'strike'], code: ['code'] };
    const tag = { bold: 'strong', italic: 'em', strike: 'del', code: 'code' }[command];
    const startElement = selection.anchorNode.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection.anchorNode.parentElement;
    const endElement = selection.focusNode.nodeType === Node.ELEMENT_NODE ? selection.focusNode : selection.focusNode.parentElement;
    const startAncestor = startElement?.closest(tags[command].join(','));
    const endAncestor = endElement?.closest(tags[command].join(','));
    const range = selection.getRangeAt(0);
    if (startAncestor && startAncestor === endAncestor && range.toString() === startAncestor.textContent) {
      const parent = startAncestor.parentNode;
      const nodes = [...startAncestor.childNodes];
      while (startAncestor.firstChild) parent.insertBefore(startAncestor.firstChild, startAncestor);
      startAncestor.remove();
      if (nodes.length) {
        const restore = document.createRange();
        restore.setStartBefore(nodes[0]);
        restore.setEndAfter(nodes[nodes.length - 1]);
        selection.removeAllRanges();
        selection.addRange(restore);
      }
      return;
    }
    const wrapper = document.createElement(tag);
    const content = range.extractContents();
    if (command === 'code') wrapper.textContent = content.textContent || '代码';
    else wrapper.append(content);
    range.insertNode(wrapper);
    const restore = document.createRange();
    restore.selectNodeContents(wrapper);
    selection.removeAllRanges();
    selection.addRange(restore);
  }

  function convertBlockShortcut(editor) {
    const selection = window.getSelection();
    if (!selection?.isCollapsed || !selection.anchorNode) return false;
    let anchor = selection.anchorNode;
    let node = anchor.nodeType === Node.ELEMENT_NODE ? anchor : anchor.parentElement;
    let block = node?.closest('p,div,h1,h2,h3');
    if (!block && anchor.parentNode === editor && anchor.nodeType === Node.TEXT_NODE) {
      block = document.createElement('p');
      anchor.replaceWith(block);
      block.append(anchor);
    }
    if (!block && anchor === editor && editor.childNodes[selection.anchorOffset]?.nodeType === Node.TEXT_NODE) {
      anchor = editor.childNodes[selection.anchorOffset];
      block = document.createElement('p');
      anchor.replaceWith(block);
      block.append(anchor);
      const caretInText = document.createRange();
      caretInText.setStart(anchor, anchor.length);
      caretInText.collapse(true);
      selection.removeAllRanges();
      selection.addRange(caretInText);
    }
    if (!block || block === editor || !editor.contains(block) || block.closest('li,blockquote,pre')) return false;
    const text = block.textContent.replace(/\u00a0/g, ' ');
    const caret = document.createRange();
    caret.selectNodeContents(block);
    try { caret.setEnd(selection.anchorNode, selection.anchorOffset); } catch { return false; }
    const caretOffset = caret.toString().length;
    const lineStart = text.lastIndexOf('\n', Math.max(0, caretOffset - 1)) + 1;
    const prefix = text.slice(lineStart, caretOffset);
    const marker = prefix.match(/^(#{1,6}|[-+*] \[[ xX]\]|[-+*]|>|1\.) ([\s\S]*)$/);
    if (!marker) return false;
    if (!marker[2] && text.length <= prefix.length) return false;

    const markerLength = marker[1].length + 1;
    const markerRange = rangeForTextOffsets(block, lineStart, lineStart + markerLength);
    if (!markerRange) return false;
    markerRange.deleteContents();
    const caretPosition = lineStart + marker[2].length;
    const newCaret = rangeForTextOffsets(block, caretPosition, caretPosition);
    if (newCaret) {
      selection.removeAllRanges();
      selection.addRange(newCaret);
    }
    let replacement;
    if (/^#{1,6}$/.test(marker[1])) replacement = document.createElement(`h${marker[1].length}`);
    else if (marker[1] === '>') replacement = document.createElement('blockquote');
    else if (/^[-+*] \[[ xX]\]$/.test(marker[1])) {
      replacement = document.createElement('ul');
      replacement.className = 'task-list';
      const item = document.createElement('li');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = /\[[xX]\]/.test(marker[1]);
      checkbox.contentEditable = 'false';
      item.append(checkbox, document.createTextNode(' '));
      while (block.firstChild) item.append(block.firstChild);
      replacement.append(item);
    }
    else {
      replacement = document.createElement(marker[1] === '1.' ? 'ol' : 'ul');
      const item = document.createElement('li');
      while (block.firstChild) item.append(block.firstChild);
      replacement.append(item);
    }
    if (/^[-+*] \[[ xX]\]$/.test(marker[1])) {
      // The checkbox list item and its text were moved into the replacement above.
    } else if (marker[1] === '>') {
      const paragraph = document.createElement('p');
      while (block.firstChild) paragraph.append(block.firstChild);
      replacement.append(paragraph);
    } else if (/^#/.test(marker[1])) {
      while (block.firstChild) replacement.append(block.firstChild);
    }
    block.replaceWith(replacement);
    if (newCaret && replacement.contains(newCaret.startContainer)) {
      selection.removeAllRanges();
      selection.addRange(newCaret);
    }
    return true;
  }

  function handleShortcutSpace(editor) {
    const selection = window.getSelection();
    if (!selection?.isCollapsed || !selection.anchorNode || !editor.contains(selection.anchorNode)) return false;
    const node = selection.anchorNode.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection.anchorNode.parentElement;
    const block = node?.closest('p,div,h1,h2,h3');
    if (!block || block === editor || block.closest('li,blockquote,pre')) return false;
    const beforeCaret = document.createRange();
    beforeCaret.selectNodeContents(block);
    try { beforeCaret.setEnd(selection.anchorNode, selection.anchorOffset); } catch { return false; }
    const prefix = beforeCaret.toString().replace(/\u00a0/g, ' ');
    if (!/^(#{1,6}|[-+*]|>|1\.|[-+*] \[[ xX]\])$/.test(prefix)) return false;
    const space = document.createTextNode(' ');
    const insertion = selection.getRangeAt(0);
    insertion.insertNode(space);
    insertion.setStartAfter(space);
    insertion.collapse(true);
    selection.removeAllRanges();
    selection.addRange(insertion);
    // Keep an empty marker as editable text so the caret remains in the same line.
    // It becomes a formatted block as soon as the user enters its first character.
    const blockText = block.textContent.replace(/\u00a0/g, ' ');
    if (blockText.length > prefix.length + 1) convertBlockShortcut(editor);
    note.text = htmlToMarkdown(editor);
    save();
    return true;
  }

  function closestListItem(node, editor) {
    const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
    const item = element?.closest('li');
    return item && editor.contains(item) ? item : null;
  }

  function indentListItem(item) {
    const list = item.parentElement;
    const previous = item.previousElementSibling;
    if (!list || !previous || !/^(UL|OL)$/.test(list.tagName)) return;
    let nested = [...previous.children].find(child => child.tagName === list.tagName);
    if (!nested) {
      nested = document.createElement(list.tagName.toLowerCase());
      if (list.classList.contains('task-list')) nested.classList.add('task-list');
      previous.append(nested);
    }
    nested.append(item);
  }

  function outdentListItem(item) {
    const nestedList = item.parentElement;
    const parentItem = nestedList?.parentElement?.closest('li');
    const outerList = parentItem?.parentElement;
    if (!nestedList || !parentItem || !outerList) return;
    outerList.insertBefore(item, parentItem.nextSibling);
    if (!nestedList.children.length) nestedList.remove();
  }

  function insertTextAtSelection(text) {
    const selection = window.getSelection();
    if (!selection?.rangeCount) return;
    const range = selection.getRangeAt(0);
    range.deleteContents();
    const node = document.createTextNode(text);
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function convertHorizontalRule(editor) {
    const selection = window.getSelection();
    if (!selection?.isCollapsed || !selection.anchorNode || !editor.contains(selection.anchorNode)) return false;
    const node = selection.anchorNode.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection.anchorNode.parentElement;
    const block = node?.closest('p,div');
    if (!block || block === editor || block.closest('li,blockquote,pre') || block.textContent.trim() !== '---') return false;
    const caret = document.createRange();
    caret.selectNodeContents(block);
    try { caret.setEnd(selection.anchorNode, selection.anchorOffset); } catch { return false; }
    if (caret.toString().trim() !== '---') return false;
    const rule = document.createElement('hr');
    const next = document.createElement('p');
    next.append(document.createElement('br'));
    block.replaceWith(rule, next);
    const range = document.createRange();
    range.setStart(next, 0);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    note.text = htmlToMarkdown(editor);
    save();
    return true;
  }

  function syncEditor(editor, event) {
    if (event.isComposing) return;
    if (!convertBlockShortcut(editor)) convertInlineShortcut(editor);
    ensureTaskListRow(editor);
    note.text = htmlToMarkdown(editor);
    save();
  }

  function ensureTaskListRow(editor) {
    const selection = window.getSelection();
    const anchor = selection?.anchorNode;
    const element = anchor?.nodeType === Node.ELEMENT_NODE ? anchor : anchor?.parentElement;
    const item = element?.closest('li');
    const list = item?.parentElement;
    if (!item || !list?.classList.contains('task-list') || item.querySelector(':scope > input[type="checkbox"]')) return;
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.contentEditable = 'false';
    item.insertBefore(document.createTextNode(' '), item.firstChild);
    item.insertBefore(checkbox, item.firstChild);
  }

  function convertInlineShortcut(editor) {
    const selection = window.getSelection();
    if (!selection?.isCollapsed || !selection.anchorNode || !editor.contains(selection.anchorNode)) return false;
    const node = selection.anchorNode.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection.anchorNode.parentElement;
    const block = node?.closest('p,div');
    if (!block || block === editor || block.closest('li,blockquote,pre,code')) return false;
    const blockText = block.textContent;
    const rangeToCaret = document.createRange();
    rangeToCaret.selectNodeContents(block);
    try { rangeToCaret.setEnd(selection.anchorNode, selection.anchorOffset); } catch { return false; }
    if (rangeToCaret.toString().length !== blockText.length) return false;
    const match = blockText.match(/\*\*([^*\n]+)\*\*$|~~([^~\n]+)~~$|`([^`\n]+)`$|\*([^*\n]+)\*$/);
    if (!match) return false;
    const group = match.slice(1).findIndex(Boolean) + 1;
    const content = match[group];
    const type = group === 1 ? 'strong' : group === 2 ? 'del' : group === 3 ? 'code' : 'em';
    const start = blockText.length - match[0].length;
    const range = rangeForTextOffsets(block, start, blockText.length);
    if (!range) return false;
    range.deleteContents();
    const wrapper = document.createElement(type);
    wrapper.textContent = content;
    range.insertNode(wrapper);
    const outsideCode = type === 'code' ? document.createTextNode('') : null;
    if (outsideCode) wrapper.after(outsideCode);
    const caret = document.createRange();
    if (outsideCode) caret.setStart(outsideCode, 0);
    else caret.setStartAfter(wrapper);
    caret.collapse(true);
    selection.removeAllRanges();
    selection.addRange(caret);
    return true;
  }

  function rangeForTextOffsets(block, start, end) {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let length = 0, startNode, endNode, startOffset = 0, endOffset = 0, node;
    while ((node = walker.nextNode())) {
      const next = length + node.nodeValue.length;
      if (!startNode && start >= length && start <= next) { startNode = node; startOffset = start - length; }
      if (end >= length && end <= next) { endNode = node; endOffset = end - length; break; }
      length = next;
    }
    if (!startNode || !endNode) return null;
    const range = document.createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    return range;
  }

  function renderMarkdown(source) {
    const lines = String(source || '').split(/\r?\n/); let out = '', paragraph = [], listStack = [];
    const inline = text => esc(text).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/~~(.+?)~~/g, '<del>$1</del>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    const closeLists = depth => { while (listStack.length > depth) { const kind = listStack.pop(); out += `</li></${kind}>`; } };
    const flush = () => { if (paragraph.length) { out += `<p>${inline(paragraph.join('\n')).replace(/\n/g, '<br>')}</p>`; paragraph = []; } closeLists(0); };
    let inCode = false, code = [];
    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      const line = lines[lineIndex];
      if (/^```/.test(line)) { if (!inCode) { flush(); inCode = true; code = []; } else { out += `<pre><code>${esc(code.join('\n'))}</code></pre>`; inCode = false; } continue; }
      if (inCode) { code.push(line); continue; }
      if (line.includes('|') && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[lineIndex + 1] || '')) {
        flush();
        const cells = row => row.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(cell => cell.replace(/\\\|/g, '|').trim());
        const header = cells(line);
        out += `<table><thead><tr>${header.map(cell => `<th>${inline(cell)}</th>`).join('')}</tr></thead><tbody>`;
        lineIndex += 2;
        while (lineIndex < lines.length && lines[lineIndex].includes('|') && lines[lineIndex].trim()) {
          out += `<tr>${cells(lines[lineIndex]).map(cell => `<td>${inline(cell)}</td>`).join('')}</tr>`;
          lineIndex++;
        }
        out += '</tbody></table>';
        lineIndex--;
        continue;
      }
      if (/^\s*([-*+])\s+\[([ xX])\]\s*(.*)$/.test(line)) { flush(); const task = line.match(/^\s*([-*+])\s+\[([ xX])\]\s*(.*)$/); out += `<ul class="task-list"><li><input type="checkbox" contenteditable="false" ${task[2].toLowerCase() === 'x' ? 'checked' : ''}> ${inline(task[3])}</li></ul>`; continue; }
      if (/^\s*---+\s*$/.test(line)) { flush(); out += '<hr>'; continue; }
      const heading = line.match(/^(#{1,6})\s+(.+)$/), quote = line.match(/^>\s?(.*)$/), listItem = line.match(/^(\s*)([-*+]|\d+[.)])\s+(.+)$/);
      if (!line.trim()) { flush(); continue; }
      if (heading) { flush(); const level = heading[1].length; out += `<h${level}>${inline(heading[2])}</h${level}>`; }
      else if (quote) { flush(); out += `<blockquote>${inline(quote[1])}</blockquote>`; }
      else if (listItem) {
        if (paragraph.length) { out += `<p>${inline(paragraph.join('\n')).replace(/\n/g, '<br>')}</p>`; paragraph = []; }
        const depth = Math.floor(listItem[1].length / 2), kind = /^\d/.test(listItem[2]) ? 'ol' : 'ul';
        if (!listStack.length) { out += `<${kind}><li>`; listStack.push(kind); }
        else {
          closeLists(depth + 1);
          if (depth >= listStack.length) { out += `<${kind}><li>`; listStack.push(kind); }
          else if (listStack[depth] !== kind) { closeLists(depth); out += `<${kind}><li>`; listStack.push(kind); }
          else out += '</li><li>';
        }
        out += inline(listItem[3]);
      }
      else { if (listStack.length) closeLists(0); paragraph.push(line); }
    }
    if (inCode) out += `<pre><code>${esc(code.join('\n'))}</code></pre>`; flush(); return out || '<p><br></p>';
  }

  function htmlToMarkdown(rootNode) {
    function serializeList(list, depth = 0) {
      const ordered = list.tagName.toLowerCase() === 'ol';
      const rows = [...list.children].filter(child => child.tagName.toLowerCase() === 'li');
      return rows.map((item, index) => {
        const body = [...item.childNodes].filter(child => !(child.nodeType === Node.ELEMENT_NODE && /^(UL|OL)$/.test(child.tagName))).map(serialize).join('').replace(/^\s+/, '').trimEnd();
        const line = `${'  '.repeat(depth)}${ordered ? `${index + 1}. ` : '- '}${body}`;
        const nested = [...item.children].filter(child => /^(UL|OL)$/.test(child.tagName)).map(child => serializeList(child, depth + 1));
        return [line, ...nested].join('\n');
      }).join('\n') + '\n\n';
    }
    function serialize(node) {
      if (node.nodeType === Node.TEXT_NODE) return node.nodeValue.replace(/\u00a0/g, ' ');
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      const tag = node.tagName.toLowerCase(), content = [...node.childNodes].map(serialize).join('');
      if (tag === 'br') return '\n';
      if (tag === 'hr') return '\n---\n';
      if (tag === 'input' && node.type === 'checkbox') return `[${node.checked ? 'x' : ' '}] `;
      if (tag === 'strong' || tag === 'b') return `**${content}**`;
      if (tag === 'em' || tag === 'i') return `*${content}*`;
      if (tag === 'del' || tag === 's' || tag === 'strike') return `~~${content}~~`;
      if (tag === 'code' && node.parentElement?.tagName.toLowerCase() !== 'pre') return `\`${content}\``;
      if (tag === 'pre') return `\`\`\`\n${node.textContent}\n\`\`\``;
      if (tag === 'a') { const href = node.getAttribute('href') || ''; return /^https?:\/\//i.test(href) ? `[${content}](${href})` : content; }
      if (/^h[1-6]$/.test(tag)) return `${'#'.repeat(Number(tag[1]))} ${content}\n\n`;
      if (tag === 'blockquote') return content.split('\n').filter(Boolean).map(line => `> ${line}`).join('\n') + '\n\n';
      if (tag === 'ul' || tag === 'ol') return serializeList(node);
      if (tag === 'li') return content;
      if (tag === 'p' || tag === 'div') return content + '\n\n';
      return content;
    }
    return [...rootNode.childNodes].map(serialize).join('').replace(/\n{3,}/g, '\n\n').trim();
  }

  function updateEdgeTab() { const tab = document.querySelector('#edgeTab'); tab.textContent = edge === 'left' ? '›' : '‹'; tab.setAttribute('aria-label', edge === 'left' ? '从左侧展开便签' : '从右侧展开便签'); }
  function expand() { shell.classList.remove('collapsed'); window.edgeNoteBridge?.control({ id, action: 'expand', edge }); }
  document.querySelector('#edgeTab').onclick = expand;
  root.addEventListener('pointerdown', event => { if (event.target.closest('.top')) dragging = true; });
  window.addEventListener('pointerup', () => { dragging = false; });
  document.documentElement.addEventListener('mouseleave', () => { if (docked && !dragging && !shell.classList.contains('collapsed')) window.edgeNoteBridge?.control({ id, action: 'collapse-check', edge }); });
  window.addEventListener('edge-note-window-state', event => { docked = Boolean(event.detail?.docked); if (event.detail?.edge) edge = event.detail.edge; updateEdgeTab(); });
  window.addEventListener('edge-note-window-control', event => { const payload = event.detail || {}; if (payload.id !== id) return; if (payload.action === 'collapse' || payload.action === 'dock-collapse') shell.classList.add('collapsed'); else if (payload.action === 'expand') shell.classList.remove('collapsed'); if (payload.action === 'dock-collapse') docked = true; if (payload.edge) edge = payload.edge; updateEdgeTab(); });
  shell.classList.toggle('edge-left', edge === 'left'); shell.classList.toggle('edge-right', edge === 'right');
  updateEdgeTab();
  render();
})();
