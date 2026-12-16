// Home: the sample team card, the sample approval and the looping app rows. Sample data only, nothing is sent.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, r = document) => r.querySelector(s);
  const SVG = { 'google-docs': 1, stripe: 1, github: 1, canva: 1 };
  const APP = { gmail: 'Gmail', slack: 'Slack', 'google-docs': 'Google Docs', canva: 'Canva', stripe: 'Stripe', github: 'GitHub', hubspot: 'HubSpot' };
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
        morph(box, () => { box.innerHTML = o.html || first; });
        $('[data-do=approve]', box).focus({ preventScroll: true });
      }
    });
    box.addEventListener('keydown', e => {
      if (e.target.id !== 's-why') return;
      if (e.key === 'Enter') $('[data-do=denied]', box).click();
      if (e.key === 'Escape') $('[data-do=cancel]', box).click();
    });
  };

  const panel = $('#s-panel'), tabs = [...document.querySelectorAll('#s-demo [role=tab]')];
  let now = TEAM[0];
  const gate = () => approval($('#s-gate'), () => ({ ...now, why: true }));
  const pick = i => {
    now = TEAM[i];
    tabs.forEach((t, n) => { t.setAttribute('aria-selected', String(n === i)); t.tabIndex = n === i ? 0 : -1; });
    panel.setAttribute('aria-labelledby', tabs[i].id);
    panel.innerHTML = body(now);
    gate();
    tabs[i].focus({ preventScroll: true });
    const bar = tabs[i].parentElement; // keep the picked tab in view on a phone, without moving the page
    bar.scrollLeft = tabs[i].offsetLeft - (bar.clientWidth - tabs[i].offsetWidth) / 2;
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(i));
    t.addEventListener('keydown', e => {
      const n = tabs.length, to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      pick((to + n) % n);
    });
  });
  gate();
  approval($('#s-try'), () => ({ done: 'Sent to Sam (sample)' }));

  // app rows: a tap stops or restarts the loop (hover and keyboard focus stop it in the CSS)
  document.querySelectorAll('.bw-mq').forEach(m => m.addEventListener('click', () => m.classList.toggle('held')));
})();
