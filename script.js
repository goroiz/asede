/* WhatsApp export viewer with Top/Bottom + mobile fixes */
(() => {
  const chat = document.getElementById('chat');
  const fileInput = document.getElementById('chatFile');
  const tmpl = document.getElementById('bubbleTpl');
  const search = document.getElementById('search');
  const meNameInput = document.getElementById('meName');
  const otherNameInput = document.getElementById('otherName');
  const toggleTheme = document.getElementById('toggleTheme');
  const scrollTopBtn = document.getElementById('scrollTop');
  const scrollBottomBtn = document.getElementById('scrollBottom');
  const fabTop = document.getElementById('fabTop');
  const fabBottom = document.getElementById('fabBottom');

  // Defaults
  let ME_NAME = 'nanda';
  let OTHER_NAME = 'broo muksin';

  meNameInput.value = ME_NAME;
  otherNameInput.value = OTHER_NAME;

  // Timestamp pattern: [dd/mm/yy, hh.mm.ss] Name: message
  const START_RE = /^\[(\d{2})\/(\d{2})\/(\d{2}), (\d{2})\.(\d{2})\.(\d{2})\] ([^:]+): (.*)$/;

  let messages = []; // {date: Date, author: string, text: string}

  function normalizeName(s){ return (s||'').trim().toLowerCase(); }

  function parseExport(text){
    messages = [];
    let current = null;

    const lines = text.replace(/\r\n/g, '\n').split('\n');
    for(const raw of lines){
      const line = raw.trimEnd();
      const m = line.match(START_RE);
      if(m){
        if(current) messages.push(current);
        const [_, dd, MM, yy, hh, mm, ss, author, body] = m;
        const dt = new Date(2000+Number(yy), Number(MM)-1, Number(dd), Number(hh), Number(mm), Number(ss));
        current = { date: dt, author: author.trim(), text: body };
      }else{
        if(current){
          current.text += '\n' + line;
        }else if(line.length){
          current = { date: new Date(), author: 'system', text: line };
        }
      }
    }
    if(current) messages.push(current);
  }

  function clearChat(){ chat.innerHTML = ''; }

  function formatTime(d){
    const hh = String(d.getHours()).padStart(2,'0');
    const mm = String(d.getMinutes()).padStart(2,'0');
    return `${hh}:${mm}`;
  }

  function formatDateSep(d){
    try{
      return d.toLocaleDateString(undefined, { weekday:'short', year:'2-digit', month:'2-digit', day:'2-digit' });
    }catch{
      return d.toDateString();
    }
  }

  function classifyContent(text){
    const t = text.trim();
    if(/^‎?sticker omitted/i.test(t)) return {kind:'sticker', label:'Sticker'};
    if(/^‎?image omitted/i.test(t))   return {kind:'image', label:'Image'};
    if(/^‎?video omitted/i.test(t))   return {kind:'video', label:'Video'};
    if(/^‎?audio omitted/i.test(t))   return {kind:'audio', label:'Audio'};
    if(/^‎?document omitted/i.test(t))return {kind:'document', label:'Document'};
    if(/^‎?This message was deleted\./i.test(t)) return {kind:'deleted', label:'Deleted message'};
    const loc = t.match(/^‎?Location:\s*(https?:\/\/\S+)/i);
    if(loc) return {kind:'location', label:'Location', url:loc[1]};
    return {kind:'text'};
  }

  function render(){
    clearChat();
    if(!messages.length){
      chat.innerHTML = '<div class="date-sep">Belum ada chat — import file .txt export WhatsApp</div>';
      return;
    }
    let lastDayKey = '';
    const meKey = normalizeName(ME_NAME);
    const otherKey = normalizeName(OTHER_NAME);

    for(const msg of messages){
      const dayKey = msg.date.toDateString();
      if(dayKey !== lastDayKey){
        const sep = document.createElement('div');
        sep.className = 'date-sep';
        sep.textContent = formatDateSep(msg.date);
        chat.appendChild(sep);
        lastDayKey = dayKey;
      }
      const isMe = normalizeName(msg.author) === meKey;
      const node = tmpl.content.firstElementChild.cloneNode(true);
      node.classList.add(isMe ? 'me' : 'other');

      const textEl = node.querySelector('.text');
      const metaEl = node.querySelector('.time');
      metaEl.textContent = formatTime(msg.date);

      const info = classifyContent(msg.text);

      if(info.kind === 'text'){
        textEl.textContent = msg.text;
      }else if(info.kind === 'location'){
        textEl.innerHTML = `<span class="badge">Location</span>\n<a href="${info.url}" target="_blank" rel="noopener">${info.url}</a>`;
        textEl.classList.add('media');
      }else{
        textEl.innerHTML = `<span class="badge">${info.label}</span>`;
        textEl.classList.add('media');
      }

      chat.appendChild(node);
    }
  }

  // File input & drag-drop
  fileInput.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if(!f) return;
    const text = await f.text();
    parseExport(text);
    render();
    smoothToBottom();
  });

  ['dragenter','dragover'].forEach(ev=>document.addEventListener(ev, e=>{
    e.preventDefault(); e.stopPropagation(); chat.classList.add('highlight');
  }));
  ['dragleave','drop'].forEach(ev=>document.addEventListener(ev, e=>{
    e.preventDefault(); e.stopPropagation(); chat.classList.remove('highlight');
  }));
  document.addEventListener('drop', async (e)=>{
    const f = e.dataTransfer?.files?.[0]; if(!f) return;
    const text = await f.text();
    parseExport(text); render(); smoothToBottom();
  });

  // Search
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    const bubbles = chat.querySelectorAll('.msg');
    bubbles.forEach(b => {
      const text = b.querySelector('.text')?.innerText.toLowerCase() || '';
      const ok = !q || text.includes(q);
      b.style.display = ok ? '' : 'none';
    });
  });

  // Name mapping
  function updateNames(){
    ME_NAME = meNameInput.value.trim() || 'nanda';
    OTHER_NAME = otherNameInput.value.trim() || 'broo muksin';
    render();
  }
  meNameInput.addEventListener('change', updateNames);
  otherNameInput.addEventListener('change', updateNames);

  // Theme toggle
  function setTheme(light){
    document.body.classList.toggle('light', !!light);
    localStorage.setItem('wa_theme', light ? 'light' : 'dark');
  }
  toggleTheme.addEventListener('click', ()=>{
    const light = !document.body.classList.contains('light');
    setTheme(light);
  });
  setTheme(localStorage.getItem('wa_theme') === 'light');

  // Scroll helpers
  function smoothToTop(){
    chat.scrollTo({top: 0, behavior: 'smooth'});
  }
  function smoothToBottom(){
    chat.scrollTo({top: chat.scrollHeight + 1000, behavior: 'smooth'});
  }
  scrollTopBtn.addEventListener('click', smoothToTop);
  scrollBottomBtn.addEventListener('click', smoothToBottom);
  fabTop.addEventListener('click', smoothToTop);
  fabBottom.addEventListener('click', smoothToBottom);

  // Show floating buttons only when content is scrollable
  function updateFabs(){
    const canScroll = chat.scrollHeight > chat.clientHeight + 20;
    const nearTop = chat.scrollTop < 40;
    const nearBottom = chat.scrollHeight - chat.clientHeight - chat.scrollTop < 40;
    fabTop.classList.toggle('show', canScroll && !nearTop);
    fabBottom.classList.toggle('show', canScroll && !nearBottom);
  }
  chat.addEventListener('scroll', updateFabs);
  window.addEventListener('resize', updateFabs);
  setInterval(updateFabs, 500);

  // Try auto-load local _chat.txt (works on same directory hosting)
  async function tryAutoLoad(){
    try{
      const res = await fetch('_chat.txt', {cache:'no-store'});
      if(res.ok){
        const text = await res.text();
        parseExport(text); render(); smoothToBottom();
      }
    }catch{ /* ignore */ }
    updateFabs();
  }
  tryAutoLoad();
})();