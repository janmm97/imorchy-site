// Home and the product pages: the sample team card, approvals, client tabs, access picker, huddle and the looping app rows.
// Each part runs only where its markup is. Sample data only, nothing is sent.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, r = document) => r.querySelector(s);
  const SVG = { 'google-docs': 1, 'google-sheets': 1, stripe: 1, github: 1, canva: 1, instagram: 1 };
  const APP = { gmail: 'Gmail', slack: 'Slack', 'google-docs': 'Google Docs', canva: 'Canva', stripe: 'Stripe', github: 'GitHub', hubspot: 'HubSpot', shopify: 'Shopify', instagram: 'Instagram', 'google-sheets': 'Google Sheets', 'google-calendar': 'Google Calendar', 'google-drive': 'Google Drive' };
  const esc = s => s.replace(/&/g, '&amp;');
  const ic = (id, cls = '') => `<svg class="bw-i${cls && ' ' + cls}" aria-hidden="true" focusable="false"><use href="/shared/icons.svg#${id}"/></svg>`;
  const logo = (id, size, named) => `<span class="bw-logo ${size}" ${named ? `role="img" aria-label="${APP[id]}"` : 'aria-hidden="true"'}><img src="/shared/logos/app/${id}.${SVG[id] ? 'svg' : 'webp'}" alt="" width="24" height="24"></span>`;
  const first = s => s.split(' ')[0];

  const TEAM = [
    { id: 'ops', t: 'Operations', face: 'blue', app: 'gmail', ask: 'Reply to this week\'s booking requests', log: [['gmail', 'Read 9 new emails in Gmail'], ['gmail', 'Drafted 3 replies']], q: 'Send 3 replies from Gmail?', who: ['Priya Shah', 'Sam Ortiz', 'Leo Martin'], draft: 'Hi Priya, Thursday at 2:30 works for us. See you then.', done: 'Sent to 3 people', note: 'Showing 1 of 3 replies. Nothing goes out until you approve.' },
    { id: 'mkt', t: 'Marketing', face: 'pink', app: 'slack', ask: 'Share this week\'s post drafts with the team', log: [['google-docs', 'Wrote 3 post drafts in Google Docs'], ['canva', 'Made 3 images in Canva']], q: 'Share 3 drafts in Slack #marketing?', who: ['#marketing'], icon: 'chat', dl: 'Message to #marketing', draft: 'Three drafts for next week are ready for review. Comments by Thursday, please.', done: 'Shared in #marketing', verb: 'share', ing: 'Sharing…' },
    { id: 'fin', t: 'Finance', face: 'green', app: 'stripe', ask: 'Remind clients about unpaid invoices', log: [['stripe', 'Found 2 unpaid invoices in Stripe'], ['gmail', 'Drafted 2 reminders']], q: 'Send 2 payment reminders from Stripe?', who: ['Northwind Studio', 'Bluebird Cafe'], dl: 'Message to Northwind Studio', draft: 'Hi, a quick reminder that invoice 1042 for $240 is due Friday. Thank you.', done: 'Sent to 2 clients' },
    { id: 'it', t: 'IT', face: 'graphite', app: 'github', ask: 'Review the open pull requests', log: [['github', 'Read 2 open pull requests'], ['github', 'Ran the checks: all pass']], q: 'Comment on 2 pull requests in GitHub?', who: ['#214 Update sign-in copy', '#215 Fix invoice totals'], icon: 'code', to: 'On', dl: 'Comment on both', draft: 'Tests pass. Ready for review after the copy fix.', done: 'Commented on 2 pull requests', verb: 'comment', ing: 'Commenting…' },
    { id: 'sales', t: 'Sales', face: 'orange', app: 'hubspot', ask: 'Follow up with this week\'s calls', log: [['hubspot', 'Found 4 calls in HubSpot'], ['hubspot', 'Drafted 4 follow-ups']], q: 'Send 4 follow-ups from HubSpot?', who: ['Dana Lee', 'Omar Haddad', 'Mia Chen', 'Tom Reyes'], draft: 'Hi Dana, thanks for the call on Tuesday. Here is the pricing sheet we discussed.', done: 'Sent to 4 people' }
  ];
  const askCard = o => `<section class="bw-ask bw-card" aria-labelledby="s-a-h"><div class="bw-ask-head">${logo(o.app, 'sm', true)}<h2 id="s-a-h">${o.q}</h2><span class="bw-status" data-s="waiting">${ic('hand')}Waiting for you</span></div><div class="bw-ask-body"><p class="bw-label">${o.to || 'To'}</p><ul class="bw-rcpts" role="list">${o.who.map(w => `<li>${ic(o.icon || 'user')}<span>${w}</span></li>`).join('')}</ul><p class="bw-label" id="s-a-dl">${o.dl || 'Message to ' + first(o.who[0])}</p><p class="bw-draft" id="s-a-d" aria-labelledby="s-a-dl">${o.draft}</p><p class="bw-ask-note">${ic('lock')}<span>${o.note || 'Nothing goes out until you approve.'}</span></p></div><div class="bw-ask-foot"><button class="bw-btn ghost" type="button" data-do="deny">${ic('x')}Deny</button><span class="bw-grow"></span><button class="bw-btn" type="button" data-do="edit" aria-pressed="false" aria-controls="s-a-d">${ic('edit')}<span>Edit</span></button><button class="bw-btn primary" type="button" data-do="approve">${ic('send')}${esc('Approve & ' + (o.verb || 'send'))}</button></div></section>`;
  const body = o => `<p class="bw-bubble">${o.ask}</p><div class="bw-agent-line"><span class="bw-face xs" aria-hidden="true"><img src="/shared/cast/${o.face}-64.webp" alt="" width="64" height="64"></span><p><b>${o.t} agent</b> did this:</p></div><ul class="bw-log" role="list">${o.log.map(([a, w]) => `<li>${logo(a, 'xs')}<span class="bw-what">${w}</span>${ic('check')}<span class="sr">done</span></li>`).join('')}</ul><div class="bw-gate" id="s-gate">${askCard(o)}</div>`;

  // swap a box's content and ease to its new height
  const morph = (box, change) => {
    const from = box.offsetHeight;
    change();
    if (still.matches) return;
    box.animate([{ height: from + 'px', overflow: 'hidden' }, { height: box.offsetHeight + 'px', overflow: 'hidden' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
    box.firstElementChild?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 80, fill: 'backwards' });
  };
  const result = (box, ok, text) => {
    morph(box, () => { box.innerHTML = `<div class="bw-sent bw-card">${ic(ok ? 'check-circle-fill' : 'x')}<p tabindex="-1"><b>${text}</b></p><button class="bw-link" type="button" data-do="reset">Reset demo</button></div>`; });
    $('p', box).focus({ preventScroll: true });
  };
  // one approval: the box, how to draw it again, and the words it uses
  const approval = (box, words) => {
    const first = box.innerHTML;
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-do]'), o = words();
      if (!b) return;
      const act = b.dataset.do, foot = b.closest('.bw-ask-foot,.bw-btns');
      if (act === 'approve') {
        b.innerHTML = ic('spinner', 'spin') + (o.ing || 'Sending…');
        b.classList.add('busy');
        box.querySelectorAll('button').forEach(x => { x.disabled = x !== b; });
        b.dataset.do = '';
        setTimeout(() => b.isConnected && result(box, true, o.done), 700);
      }
      if (act === 'deny') {
        if (!o.why) return result(box, false, 'Denied · nothing was sent');
        foot.hidden = true;
        foot.insertAdjacentHTML('afterend', `<div class="bw-deny-why"><label class="bw-label" for="s-why">Why deny? The agent reads this. Optional.</label><input class="bw-input" id="s-why" autocomplete="off"><button class="bw-btn ghost" type="button" data-do="cancel">Cancel</button><button class="bw-btn primary" type="button" data-do="denied">${ic('x')}Deny</button></div>`);
        $('#s-why').focus({ preventScroll: true });
      }
      if (act === 'denied') result(box, false, 'Denied · nothing was sent');
      if (act === 'cancel') {
        b.closest('.bw-deny-why').remove();
        $('.bw-ask-foot', box).hidden = false;
        $('[data-do=deny]', box).focus({ preventScroll: true });
      }
      if (act === 'edit') {
        const d = $('.bw-draft', box), on = !d.isContentEditable;
        d.contentEditable = String(on);
        if (on) { d.setAttribute('role', 'textbox'); d.setAttribute('aria-multiline', 'true'); d.focus({ preventScroll: true }); } else { d.removeAttribute('role'); d.removeAttribute('aria-multiline'); }
        b.setAttribute('aria-pressed', String(on));
        $('span', b).textContent = on ? 'Done editing' : 'Edit';
      }
      if (act === 'reset') {
        morph(box, () => { box.innerHTML = first; });
        $('[data-do=approve]', box).focus({ preventScroll: true });
      }
    });
    box.addEventListener('keydown', e => {
      if (e.target.id !== 's-why') return;
      if (e.key === 'Enter') $('[data-do=denied]', box).click();
      if (e.key === 'Escape') $('[data-do=cancel]', box).click();
    });
  };

  // tabs and radios: click or arrow keys pick one
  const arrows = (list, pick) => list.forEach((t, i) => {
    t.addEventListener('click', () => pick(i));
    t.addEventListener('keydown', e => {
      const n = list.length, to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      pick((to + n) % n);
    });
  });
  const choose = (list, i, attr) => {
    list.forEach((t, n) => { t.setAttribute(attr, String(n === i)); t.tabIndex = n === i ? 0 : -1; });
    list[i].focus({ preventScroll: true });
  };
  const openTab = (tabs, i, panel) => {
    choose(tabs, i, 'aria-selected');
    panel.setAttribute('aria-labelledby', tabs[i].id);
    const bar = tabs[i].parentElement; // keep the picked tab in view on a phone, without moving the page
    bar.scrollLeft = tabs[i].offsetLeft - (bar.clientWidth - tabs[i].offsetWidth) / 2;
  };

  // Home: the team card
  if ($('#s-gate')) {
    const panel = $('#s-panel'), tabs = [...document.querySelectorAll('#s-demo [role=tab]')];
    let now = TEAM[0];
    const gate = () => approval($('#s-gate'), () => ({ ...now, why: true }));
    arrows(tabs, i => {
      now = TEAM[i];
      panel.innerHTML = body(now);
      gate();
      openTab(tabs, i, panel);
    });
    gate();
    approval($('#s-try'), () => ({ done: 'Sent to Sam (sample)' }));
  }

  // How It Works and Approvals: one sample approval each
  const one = $('#s-how-gate,#s-ap-gate');
  if (one) approval(one, () => ({ ...TEAM[0], why: true }));

  // AI Agent Builder: read or full access per app
  const acc = $('#s-b-acc');
  if (acc) acc.querySelectorAll('[role=radiogroup]').forEach(g => {
    const radios = [...g.querySelectorAll('[role=radio]')];
    arrows(radios, i => {
      choose(radios, i, 'aria-checked');
      const full = acc.querySelectorAll('[data-v=full][aria-checked=true]').length, all = acc.querySelectorAll('[role=radiogroup]').length;
      $('#s-b-sum').textContent = `${all - full} read only, ${full} full access. ${full ? 'Sending still waits for your Approve.' : 'With read only everywhere, this agent can look but not write.'}`;
    });
  });

  // Workspaces: three sample clients
  const CLIENTS = [
    { apps: ['gmail', 'google-calendar', 'google-drive'], t: 'Bright Smile Dental', p: 'Bookings, reminders and patient replies.', own: 'Its own Gmail and Calendar' },
    { apps: ['canva', 'instagram', 'google-sheets'], t: 'Northwind Studio', p: 'Posts, client reports and approvals.', own: 'Its own Canva and Instagram' },
    { apps: ['shopify', 'stripe', 'gmail'], t: 'Bluebird Goods', p: 'Orders, refunds and customer email.', own: 'Its own Shopify and Stripe' }
  ];
  const client = $('#s-cp');
  if (client) {
    const tabs = [...document.querySelectorAll('#s-clients-ui [role=tab]')];
    arrows(tabs, i => {
      const c = CLIENTS[i];
      client.innerHTML = `<div class="bw-logos">${c.apps.map(a => logo(a, 'md', true)).join('')}</div><h3 class="bw-t3">${c.t}</h3><p class="bw-muted">${c.p} Sample workspace.</p><ul class="bw-ticks" role="list">${[c.own, 'Its own agents and files', 'Nothing shared with other clients'].map(x => `<li>${ic('check')}<span>${x}</span></li>`).join('')}</ul>`;
      openTab(tabs, i, client);
    });
  }

  // Huddles: talking -> the plan -> approved, or sent back with a note
  const hud = $('.bw-hud');
  if (hud) {
    const talk = hud.innerHTML;
    const who = (rows, end = '') => `<ul role="list">${rows.map(([f, t, x]) => `<li><span class="bw-face xs" aria-hidden="true"><img src="/shared/cast/${f}-64.webp" alt="" width="64" height="64"></span><span><strong>${t}</strong> ${x}${end}</span></li>`).join('')}</ul>`;
    const btn = (to, icon, text, cls = '') => `<button class="bw-btn${cls}" type="button" data-hud="${to}">${icon && ic(icon)}<span>${text}</span></button>`;
    const STATE = {
      plan: ['hand', 'Proposal ready', `<h3>The plan</h3><p>New prices start 1 February. The two renewals get a call by 9 January. Everyone else gets one email on 12 January.</p><h3>Who does what</h3>${who([['orange', 'Sales', 'Calls the two renewals and logs the answers'], ['pink', 'Marketing', 'Drafts the customer email'], ['green', 'Finance', 'Updates February invoices to the new rate']])}<h3>Still disagree on</h3><p>Finance wants no exceptions. Sales wants to keep the old price for the two renewals until April.</p><h3>Questions for you</h3><fieldset><legend>Do the two renewals keep the old price until April?</legend><label><input type="radio" name="hudq" checked> Yes <span class="bw-muted">(what they recommend)</span></label><label><input type="radio" name="hudq"> No, same date for everyone</label></fieldset>`, btn('back', 'undo', 'Send back') + btn('done', 'check', 'Approve the plan', ' primary')],
      done: ['check', 'Approved', `<p>Each agent now does its own part as a normal task. Anything that sends or pays still stops for your approval.</p>${who([['orange', 'Sales', 'Preparing call notes for two renewals'], ['pink', 'Marketing', 'Drafting the customer email'], ['green', 'Finance', 'Preparing the February invoice changes']], ` <span class="bw-status">${ic('clock')}Working</span>`)}`, btn('talk', 'refresh', 'Start the sample again')],
      back: ['undo', 'Sent back', '<label class="bw-label" for="s-back">What should they change?</label><textarea class="bw-input" id="s-back" rows="3">Give every customer 30 days’ notice, not just the renewals.</textarea><p class="bw-meta">They pick up where they stopped, with your note in front of them.</p>', btn('plan', '', 'Cancel') + btn('talk', '', 'Keep talking', ' primary')]
    };
    const toasts = document.createElement('div');
    toasts.className = 'bw-toasts';
    toasts.setAttribute('role', 'status');
    $('#main').append(toasts);
    const toast = text => {
      toasts.innerHTML = `<div class="bw-toast"><p>${text}</p><button class="bw-btn icon sm ghost" type="button" aria-label="Dismiss">${ic('x')}</button></div>`;
      const t = toasts.firstElementChild;
      $('button', t).addEventListener('click', () => { t.remove(); $('#s-jump')?.focus({ preventScroll: true }); });
      const tidy = () => t.matches(':hover,:focus-within') ? setTimeout(tidy, 2000) : t.remove();
      setTimeout(tidy, 5000);
    };
    hud.addEventListener('click', e => {
      const to = e.target.closest('[data-hud]')?.dataset.hud;
      if (!to) return;
      hud.innerHTML = talk;
      if (to !== 'talk') {
        const [icon, label, main, foot] = STATE[to], s = $('.bw-status', hud), head = $('.bw-hud-h', hud);
        s.dataset.s = to === 'done' ? 'done' : 'waiting';
        s.innerHTML = ic(icon) + label;
        while (head.nextElementSibling) head.nextElementSibling.remove();
        head.insertAdjacentHTML('afterend', `<div class="bw-hud-p">${main}</div><div class="bw-hud-f">${foot}</div>`);
      }
      $('#s-hud-h').focus({ preventScroll: true });
    });
    hud.addEventListener('submit', e => {
      e.preventDefault();
      const input = $('#s-jump'), text = input.value.trim();
      if (!text) return input.focus();
      const li = document.createElement('li');
      li.innerHTML = `<span class="bw-face you" aria-hidden="true">${ic('user')}</span><div><strong>You</strong><p></p></div>`;
      $('p', li).textContent = text;
      $('#s-hud-log').append(li);
      input.value = '';
      toast('Added. They read it on their next turn.');
    });
  }

  // app rows: a tap stops or restarts the loop (hover and keyboard focus stop it in the CSS)
  document.querySelectorAll('.bw-mq').forEach(m => m.addEventListener('click', () => m.classList.toggle('held')));
  // agent pages: copy the prompt; if the browser blocks it, leave the text selected for Ctrl+C
  const cp = $('#s-copy'), cpT = $('#s-prompt'), cpS = $('#s-copy-st');
  if (cp && cpT && cpS) {
    let t;
    const label = ok => { cp.innerHTML = `${ic(ok ? 'check' : 'copy')}<span>${ok ? 'Copied' : 'Copy the prompt'}</span>`; };
    const done = ok => {
      clearTimeout(t); label(ok);
      cpS.textContent = ok ? 'Prompt copied. Paste it into your AI Agent Builder.' : 'Your browser blocked the copy. The text is selected: press Ctrl+C, or ⌘C on a Mac.';
      if (ok) t = setTimeout(() => label(false), 4000); else { cpT.focus(); cpT.select(); }
    };
    cp.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(cpT.value); done(true); }
      catch { cpT.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} done(ok); }
    });
  }
})();
