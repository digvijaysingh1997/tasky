/* Tasky app — basic task management + a friendly built-in chat buddy.
   Everything is client-side: tasks live in localStorage, the "AI buddy" is a
   simple offline helper (no server, no API key, no security). It's a toy! */

(function () {
  'use strict';

  var STATUSES = ['todo', 'doing', 'done'];
  var LABELS   = { todo: 'To-Do 📝', doing: 'Doing ⏳', done: 'Done ✅' };

  // ── user + storage ──────────────────────────────────────────────
  var user = { name: 'Friend', avatar: '🐣' };
  try { var u = JSON.parse(localStorage.getItem('tasky_user')); if (u && u.name) user = u; } catch (e) {}

  var tasks = [];
  try { tasks = JSON.parse(localStorage.getItem('tasky_tasks')) || []; } catch (e) { tasks = []; }
  function save() { localStorage.setItem('tasky_tasks', JSON.stringify(tasks)); }
  function uid() { return 't' + Math.random().toString(36).slice(2, 9); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]; }); }

  // ── task actions ────────────────────────────────────────────────
  function addTask(text) {
    text = (text || '').trim();
    if (!text) return null;
    var t = { id: uid(), text: text, status: 'todo' };
    tasks.push(t); save(); render();
    return t;
  }
  function moveTask(id) {
    var t = find(id); if (!t) return;
    var i = STATUSES.indexOf(t.status);
    t.status = STATUSES[Math.min(i + 1, STATUSES.length - 1)];
    if (t.status === 'done') confetti();
    save(); render();
  }
  function backTask(id) {
    var t = find(id); if (!t) return;
    var i = STATUSES.indexOf(t.status);
    t.status = STATUSES[Math.max(i - 1, 0)];
    save(); render();
  }
  function delTask(id) { tasks = tasks.filter(function (t) { return t.id !== id; }); save(); render(); }
  function find(id) { for (var i = 0; i < tasks.length; i++) if (tasks[i].id === id) return tasks[i]; return null; }
  function findByText(q) {
    q = q.toLowerCase().trim();
    for (var i = 0; i < tasks.length; i++) if (tasks[i].text.toLowerCase().indexOf(q) !== -1) return tasks[i];
    return null;
  }

  // ── render ──────────────────────────────────────────────────────
  function render() {
    var board = document.getElementById('board');
    board.innerHTML = STATUSES.map(function (st) {
      var items = tasks.filter(function (t) { return t.status === st; });
      var rows = items.length ? items.map(function (t) {
        return '<div class="task' + (st === 'done' ? ' is-done' : '') + '">' +
          (st !== 'todo' ? '<button class="mv" title="Move back" data-back="' + t.id + '">◀</button>' : '') +
          '<span class="txt">' + esc(t.text) + '</span>' +
          (st !== 'done' ? '<button class="mv" title="Move forward" data-fwd="' + t.id + '">▶</button>' : '') +
          '<button class="del" title="Delete" data-del="' + t.id + '">🗑️</button>' +
        '</div>';
      }).join('') : '<div class="empty">nothing here yet 🌱</div>';
      return '<div class="card col ' + st + '"><h2>' + LABELS[st] + ' <span class="count">(' + items.length + ')</span></h2>' + rows + '</div>';
    }).join('');

    board.querySelectorAll('[data-fwd]').forEach(function (b) { b.onclick = function () { moveTask(b.dataset.fwd); }; });
    board.querySelectorAll('[data-back]').forEach(function (b) { b.onclick = function () { backTask(b.dataset.back); }; });
    board.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () { delTask(b.dataset.del); }; });
  }

  // ── confetti 🎉 ─────────────────────────────────────────────────
  function confetti() {
    var bits = ['🎉','⭐','🎈','✨','🌈','💛'];
    for (var i = 0; i < 16; i++) {
      var s = document.createElement('span');
      s.textContent = bits[i % bits.length];
      s.style.cssText = 'position:fixed;left:' + (40 + Math.random() * 20) + '%;top:40%;font-size:' + (18 + Math.random() * 20) + 'px;pointer-events:none;z-index:99;transition:transform 1s ease,opacity 1s ease;';
      document.body.appendChild(s);
      (function (el) {
        requestAnimationFrame(function () {
          el.style.transform = 'translate(' + (Math.random() * 400 - 200) + 'px,' + (Math.random() * 400 - 120) + 'px) rotate(' + (Math.random() * 720 - 360) + 'deg)';
          el.style.opacity = '0';
        });
        setTimeout(function () { el.remove(); }, 1100);
      })(s);
    }
  }

  // ── AI buddy (offline, rule-based helper) ───────────────────────
  function buddyReply(text) {
    var q = text.toLowerCase().trim();
    var add = q.match(/^(?:add|new|create|remind me to|i need to|todo:?)\s+(.+)/i);
    if (add) { var t = addTask(add[1].replace(/^task\s+/i, '')); return t ? 'Okie! I added "' + t.text + '" to your To-Do list 📝' : 'Hmm, tell me what to add!'; }

    var done = q.match(/^(?:done|finish|complete|completed)\s+(.+)/i);
    if (done) { var d = findByText(done[1]); if (d) { d.status = 'done'; save(); render(); confetti(); return 'Yay! Marked "' + d.text + '" as done ✅ You rock!'; } return "I couldn't find that one 🙈"; }

    if (/^(hi|hello|hey|yo|hiya|namaste)\b/.test(q)) return 'Hii ' + user.name + '! 👋 Wanna add a task? Just say "add water the plants" 🌱';
    if (/\b(help|what can you do|how)\b/.test(q)) return "I'm your tiny helper! Try:\n• \"add buy milk\"\n• \"done buy milk\"\n• \"how many tasks?\"\n• \"what should I do?\" 🐣";
    if (/how many|left|remaining|count/.test(q)) { var left = tasks.filter(function (t) { return t.status !== 'done'; }).length; return left ? "You've got " + left + " thing" + (left === 1 ? '' : 's') + " to do. You can do it! 💪" : "All done! Nothing left 🎉 Time for a snack 🍪"; }
    if (/what.*(do|next)|suggest|pick/.test(q)) { var n = tasks.filter(function (t) { return t.status === 'todo'; })[0]; return n ? 'How about starting "' + n.text + '"? ▶️' : "Your To-Do list is empty — add something fun! ✨"; }
    if (/thank|thanks|thx|ty\b/.test(q)) return "Anytime! 🤗 You're doing great.";
    if (/bye|see ya|goodbye/.test(q)) return 'Bye bye! Come back soon 🎈';
    if (/(love|cute|awesome|nice|good)\b/.test(q)) return 'Aww 🥹 you\'re the best!';
    return "I'm just a little helper 🐣 Try \"add <something>\", \"done <something>\", or \"what should I do?\"";
  }

  function pushMsg(who, text) {
    var log = document.getElementById('buddyLog');
    var d = document.createElement('div');
    d.className = 'msg ' + who;
    d.innerHTML = esc(text).replace(/\n/g, '<br>');
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
  }

  function wireBuddy() {
    var fab = document.getElementById('buddyFab');
    var panel = document.getElementById('buddyPanel');
    var input = document.getElementById('buddyInput');
    fab.onclick = function () { panel.classList.toggle('open'); if (panel.classList.contains('open')) input.focus(); };
    document.getElementById('buddyClose').onclick = function () { panel.classList.remove('open'); };
    function send() {
      var v = (input.value || '').trim(); if (!v) return;
      pushMsg('me', v); input.value = '';
      setTimeout(function () { pushMsg('bot', buddyReply(v)); }, 280);
    }
    document.getElementById('buddySend').onclick = send;
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') send(); });
    pushMsg('bot', "Hi " + user.name + "! I'm Buddy 🐣 Say \"add walk the dog\" and I'll pop it on your list!");
  }

  // ── init ────────────────────────────────────────────────────────
  window.addEventListener('DOMContentLoaded', function () {
    document.getElementById('whoName').textContent = user.name;
    document.getElementById('whoAv').textContent = user.avatar;

    var box = document.getElementById('newTask');
    document.getElementById('addBtn').onclick = function () { if (addTask(box.value)) box.value = ''; box.focus(); };
    box.addEventListener('keydown', function (e) { if (e.key === 'Enter') { if (addTask(box.value)) box.value = ''; } });

    if (!tasks.length) { tasks = [
      { id: uid(), text: 'Draw a doodle 🎨', status: 'todo' },
      { id: uid(), text: 'Drink some water 💧', status: 'doing' },
      { id: uid(), text: 'Smile today 😄', status: 'done' },
    ]; save(); }

    render();
    wireBuddy();
  });
})();
