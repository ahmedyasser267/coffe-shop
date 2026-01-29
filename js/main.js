/**
 * Build Your Coffee Blend — حبوب تنزل من أوعية → طبق.
 * Hyper-realistic physics: gravity, air resistance, rotation, bean–bean
 * and bowl collision, natural spread and settling. No easing.
 */

(function () {
  'use strict';

  const BEAN_IDS = ['brasilian', 'yemeni', 'ethiopian', 'colombian', 'italian'];
  const BEANS = {
    brasilian: { name: 'برازيلي سانتوس', desc: 'كريمي، شوكولاتة', pricePer10g: 1.22 },
    yemeni: { name: 'يمني مخا', desc: 'فواكه، شبيه بالنبيذ', pricePer10g: 1.48 },
    ethiopian: { name: 'إثيوبي يرجشافي', desc: 'زهري، حمضيات', pricePer10g: 1.32 },
    colombian: { name: 'كولومبي سوبريمو', desc: 'بندق، كراميل', pricePer10g: 1.28 },
    italian: { name: 'إيطالي داكن', desc: 'قوي، مدخّن', pricePer10g: 1.18 }
  };

  const FLAVOR_BUILDERS = {
    brasilian: 'كريمي، شوكولاتة',
    yemeni: 'فواكه، شبيه بالنبيذ',
    ethiopian: 'زهري، حمضيات',
    colombian: 'بندق، كراميل',
    italian: 'قوي، مدخّن'
  };

  let state = {
    grams: { brasilian: 0, yemeni: 0, ethiopian: 0, colombian: 0, italian: 0 },
    totalGrams: 0,
    grind: 'whole'
  };

  const BEANS_PER_10G = 4;
  const LERP_SPEED = 10;

  const BEAN_W = 44;
  const BEAN_H = 30;
  const BEAN_R = 14;

  /* Physics — realism, no shortcuts. Units: px, s. */
  const GRAVITY = 1100;
  const AIR_DRAG = 0.022;
  const RESTITUTION_BOWL = 0.28;
  const RESTITUTION_BEAN = 0.42;
  const FRICTION_BOWL = 0.72;
  const SETTLE_SPEED = 12;
  const SETTLE_FRAMES = 6;
  const OMEGA_DAMP = 0.97;
  const TORQUE_NOISE = 0.8;

  let layerEl;
  let stageEl;
  let bowlEl;
  let bowlInteriorEl;
  let displayedWeight = 0;
  let targetWeight = 0;
  let lastTime = 0;

  function totalPrice() {
    let p = 0;
    for (const [id, g] of Object.entries(state.grams)) {
      if (g <= 0) continue;
      const b = BEANS[id];
      p += (g / 10) * (b ? b.pricePer10g : 1.22);
    }
    return Math.round(p * 100) / 100;
  }

  function updateTotalGrams() {
    state.totalGrams = Object.values(state.grams).reduce((a, b) => a + b, 0);
  }

  function updateGramDisplays() {
    document.querySelectorAll('.gram-value').forEach(el => {
      const bean = el.dataset.bean;
      if (bean && state.grams[bean] !== undefined) el.textContent = state.grams[bean];
    });
  }

  function buildFlavorText() {
    const parts = [];
    for (const [id, g] of Object.entries(state.grams)) {
      if (g > 0 && FLAVOR_BUILDERS[id]) parts.push(FLAVOR_BUILDERS[id]);
    }
    return parts.length ? parts.join('. ') + '.' : '—';
  }

  function updateSummary() {
    const list = document.getElementById('summaryList');
    if (!list) return;
    const entries = Object.entries(state.grams).filter(([, g]) => g > 0);
    list.innerHTML = '';
    if (entries.length === 0) {
      const li = document.createElement('li');
      li.className = 'summary-empty';
      li.id = 'summaryEmpty';
      li.textContent = 'أضف حبوباً لبناء مزيجك — أنت من يتحكم.';
      list.appendChild(li);
    } else {
      entries.forEach(([id, g]) => {
        const b = BEANS[id];
        const li = document.createElement('li');
        li.className = 'summary-item';
        li.textContent = `${b ? b.name : id} ${g}غ`;
        list.appendChild(li);
      });
    }
    const fEl = document.getElementById('flavorText');
    if (fEl) fEl.textContent = buildFlavorText();
    const wEl = document.getElementById('summaryWeight');
    if (wEl) wEl.textContent = `${state.totalGrams}غ`;
    const pEl = document.getElementById('summaryPrice');
    if (pEl) pEl.textContent = `$${totalPrice().toFixed(2)}`;
  }

  function updateCheckout() {
    const nameEl = document.getElementById('reviewBlendName');
    const descEl = document.getElementById('reviewBlendDesc');
    const imgEl = document.getElementById('reviewBlendImg');
    if (nameEl) nameEl.textContent = state.totalGrams ? 'مزيجك المخصص' : '—';
    if (descEl) descEl.textContent = buildFlavorText();
    if (imgEl) {
      imgEl.style.backgroundImage = state.totalGrams ? "url('images/beans.png')" : 'none';
      imgEl.style.backgroundSize = 'cover';
      imgEl.style.backgroundPosition = 'center';
    }
    const sub = totalPrice();
    const ship = 3.5;
    const tax = Math.round((sub + ship) * 0.02 * 100) / 100;
    const total = Math.round((sub + ship + tax) * 100) / 100;
    const op = document.getElementById('orderPrice');
    const ot = document.getElementById('orderTax');
    const oT = document.getElementById('orderTotal');
    if (op) op.textContent = `$${sub.toFixed(2)}`;
    if (ot) ot.textContent = `$${tax.toFixed(2)}`;
    if (oT) oT.textContent = `$${total.toFixed(2)}`;
  }

  function tickScaleAndSummary() {
    updateTotalGrams();
    if (state.totalGrams <= 0 && window.BeansScene && window.BeansScene.clearBowl) {
      window.BeansScene.clearBowl();
    }
    targetWeight = state.totalGrams;
    displayedWeight = state.totalGrams;
    updateScaleDOM();
    updateGramDisplays();
    updateSummary();
    updateCheckout();
  }

  function updateScaleDOM() {
    const el = document.getElementById('scaleValue');
    if (!el) return;
    el.textContent = Math.round(displayedWeight);
  }

  function getContainerSpoutPx(beanId) {
    const card = document.querySelector('.container-card[data-bean="' + beanId + '"]');
    const opening = card ? card.querySelector('.funnel-opening') : null;
    const lr = layerEl.getBoundingClientRect();
    const hh = BEAN_H / 2;
    if (!card || !opening) {
      const i = BEAN_IDS.indexOf(beanId);
      const frac = (i + 0.5) / BEAN_IDS.length;
      return { cx: lr.width * frac, cy: 80 + hh };
    }
    const r = opening.getBoundingClientRect();
    return {
      cx: r.left + r.width / 2 - lr.left,
      cy: r.top + r.height / 2 - lr.top
    };
  }

  function getBowlBounds() {
    if (!layerEl || !bowlEl) return null;
    const lr = layerEl.getBoundingClientRect();
    const br = bowlEl.getBoundingClientRect();
    if (!br.width) return null;
    const top = br.top - lr.top;
    const left = br.left - lr.left;
    const w = br.width;
    const h = br.height;
    return {
      floorY: top + h * 0.88,
      leftX: left + BEAN_R,
      rightX: left + w - BEAN_R,
      centerX: left + w / 2,
      topY: top
    };
  }

  function initBeans() {
    layerEl = document.getElementById('beansFallLayer');
    stageEl = document.querySelector('.blending-stage');
    bowlEl = document.getElementById('bowlImg') || document.querySelector('.glass-bowl');
    bowlInteriorEl = document.getElementById('bowlInterior');
    if (!layerEl || !stageEl) return;

    const falling = [];
    const landed = [];
    let batchQueue = [];
    let batchTimer = null;
    let animId = null;

    function processBatchQueue() {
      if (batchQueue.length === 0) return;
      const head = batchQueue[0];
      const { beanId, count, addedGrams } = head;
      const gramsPerBean = count > 0 ? addedGrams / count : 0;
      const origin = getContainerSpoutPx(beanId);
      const bowl = getBowlBounds();
      const centerX = bowl ? bowl.centerX : (layerEl ? layerEl.getBoundingClientRect().width / 2 : 0);
      const n = Math.min(count, 1 + Math.floor(Math.random() * 3));
      const spread = 10 + (Math.random() - 0.5) * 4;
      for (let i = 0; i < n; i++) {
        const el = document.createElement('div');
        el.className = 'falling-bean';
        const cx = origin.cx + (i - (n - 1) / 2) * spread + (Math.random() - 0.5) * 4;
        const cy = origin.cy;
        const towardCenter = (centerX - origin.cx) * 0.012;
        el.style.left = (cx - BEAN_W / 2) + 'px';
        el.style.top = (cy - BEAN_H / 2) + 'px';
        const rot0 = (Math.random() - 0.5) * 50;
        const scale = 0.88 + Math.random() * 0.24;
        const mass = 0.92 + Math.random() * 0.16;
        el.style.transform = 'rotate(' + rot0 + 'deg) scale(' + scale + ')';
        el.style.transformOrigin = '50% 50%';
        layerEl.appendChild(el);
        falling.push({
          el,
          x: cx,
          y: cy,
          vx: towardCenter + (Math.random() - 0.5) * 8,
          vy: (Math.random() - 0.2) * 6,
          rot: rot0,
          omega: (Math.random() - 0.5) * 180,
          mass,
          scale,
          gramShare: gramsPerBean,
          originCx: origin.cx
        });
      }
      head.count -= n;
      if (head.count <= 0) batchQueue.shift();
    }

    function runPhysics(dt) {
      const bowl = getBowlBounds();

      for (let i = 0; i < falling.length; i++) {
        const b = falling[i];
        b.vy += GRAVITY * dt;
        b.vx *= (1 - AIR_DRAG * dt);
        b.vy *= (1 - AIR_DRAG * dt);
        if (bowl && b.y + BEAN_R < bowl.floorY) {
          const drift = (bowl.centerX - b.x) * 0.0007 * dt;
          b.vx += drift;
        }
        b.omega += (Math.random() - 0.5) * TORQUE_NOISE * 60 * dt;
        b.omega *= OMEGA_DAMP;
        b.rot += b.omega * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }

      for (let i = 0; i < falling.length; i++) {
        for (let j = i + 1; j < falling.length; j++) {
          const a = falling[i];
          const b = falling[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.001;
          if (d < 2 * BEAN_R) {
            const nx = dx / d;
            const ny = dy / d;
            const overlap = 2 * BEAN_R - d;
            a.x -= nx * overlap * (a.mass / (a.mass + b.mass));
            a.y -= ny * overlap * (a.mass / (a.mass + b.mass));
            b.x += nx * overlap * (b.mass / (a.mass + b.mass));
            b.y += ny * overlap * (b.mass / (a.mass + b.mass));
            const dvx = b.vx - a.vx;
            const dvy = b.vy - a.vy;
            const dn = dvx * nx + dvy * ny;
            if (dn < 0) continue;
            const imp = (1 + RESTITUTION_BEAN) * dn / (1 / a.mass + 1 / b.mass);
            a.vx += (imp / a.mass) * nx;
            a.vy += (imp / a.mass) * ny;
            b.vx -= (imp / b.mass) * nx;
            b.vy -= (imp / b.mass) * ny;
          }
        }
      }

      for (let i = falling.length - 1; i >= 0; i--) {
        const b = falling[i];

        if (!bowl) {
          b.el.style.left = (b.x - BEAN_W / 2) + 'px';
          b.el.style.top = (b.y - BEAN_H / 2) + 'px';
          b.el.style.transform = 'rotate(' + b.rot + 'deg) scale(' + b.scale + ')';
          b.el.style.transformOrigin = '50% 50%';
          continue;
        }

        if (b.y + BEAN_R < bowl.floorY) {
          b.el.style.left = (b.x - BEAN_W / 2) + 'px';
          b.el.style.top = (b.y - BEAN_H / 2) + 'px';
          b.el.style.transform = 'rotate(' + b.rot + 'deg) scale(' + b.scale + ')';
          b.el.style.transformOrigin = '50% 50%';
          continue;
        }

        const overBowl = b.x >= bowl.leftX && b.x <= bowl.rightX;
        if (!overBowl) {
          if (b.y > bowl.floorY + 120) {
            b.el.remove();
            falling.splice(i, 1);
          } else {
            b.el.style.left = (b.x - BEAN_W / 2) + 'px';
            b.el.style.top = (b.y - BEAN_H / 2) + 'px';
            b.el.style.transform = 'rotate(' + b.rot + 'deg) scale(' + b.scale + ')';
            b.el.style.transformOrigin = '50% 50%';
          }
          continue;
        }

        /* تقع في الوعاء → نضيفها داخل bowl-interior */
        placeLanded(b, landed);
        b.el.remove();
        falling.splice(i, 1);
        pulseScale();
      }
    }

    function placeLanded(b, landed) {
      if (!bowlInteriorEl) return;
      const ir = bowlInteriorEl.getBoundingClientRect();
      const lr = layerEl.getBoundingClientRect();
      const cols = 6;
      const col = landed.length % cols;
      const row = Math.floor(landed.length / cols);
      const stepX = 10;
      const stepY = 6;
      let lx = ir.width / 2 + (col - (cols - 1) / 2) * stepX + (Math.random() - 0.5) * 4 - 18;
      let ly = ir.height / 2 + row * stepY + (Math.random() - 0.5) * 3 - 12;
      const R = 10;
      for (let iter = 0; iter < 8; iter++) {
        let ch = false;
        for (let k = 0; k < landed.length; k++) {
          const L = landed[k];
          const dx = (lx + 18) - (L.lx + 18);
          const dy = (ly + 12) - (L.ly + 12);
          const d = Math.hypot(dx, dy) || 0.001;
          if (d < 2 * R) {
            const nx = dx / d;
            const ny = dy / d;
            lx += nx * (2 * R - d) * 0.5;
            ly += ny * (2 * R - d) * 0.5;
            ch = true;
          }
        }
        const pad = 2;
        if (lx < pad) { lx = pad; ch = true; }
        if (ly < pad) { ly = pad; ch = true; }
        if (lx > ir.width - 36 - pad) { lx = ir.width - 36 - pad; ch = true; }
        if (ly > ir.height - 24 - pad) { ly = ir.height - 24 - pad; ch = true; }
        if (!ch) break;
      }
      const el = document.createElement('div');
      el.className = 'landed-bean';
      el.style.left = lx + 'px';
      el.style.top = ly + 'px';
      el.style.transform = 'rotate(' + (b.rot % 360) + 'deg)';
      el.style.transformOrigin = '50% 50%';
      bowlInteriorEl.appendChild(el);
      landed.push({ el, lx, ly });
    }

    function scaleLerp(dt) {
      const d = targetWeight - displayedWeight;
      if (Math.abs(d) < 0.5) displayedWeight = targetWeight;
      else displayedWeight += d * Math.min(1, LERP_SPEED * dt);
      updateScaleDOM();
    }

    function loop(now) {
      animId = requestAnimationFrame(loop);
      if (lastTime <= 0) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 1 / 30);
      lastTime = now;
      scaleLerp(dt);
      if (falling.length > 0) runPhysics(dt);
    }

    function pulseScale() {
      const el = document.getElementById('scaleValue');
      if (!el) return;
      el.classList.remove('scale-pulse');
      el.offsetHeight;
      el.classList.add('scale-pulse');
      setTimeout(function () { el.classList.remove('scale-pulse'); }, 220);
    }

    function clearBowl() {
      falling.forEach(b => b.el.remove());
      falling.length = 0;
      landed.forEach(o => o.el.remove());
      landed.length = 0;
      if (bowlInteriorEl) bowlInteriorEl.innerHTML = '';
      batchQueue.length = 0;
      if (batchTimer) { clearTimeout(batchTimer); batchTimer = null; }
    }

    function scheduleBatch() {
      if (batchQueue.length === 0) {
        batchTimer = null;
        return;
      }
      processBatchQueue();
      const delay = 38 + Math.random() * 85;
      batchTimer = setTimeout(scheduleBatch, delay);
    }

    function startPour(beanId, addGrams, beanCount) {
      batchQueue.push({ beanId, count: beanCount, addedGrams: addGrams });
      if (!batchTimer) scheduleBatch();
      lastTime = performance.now();
      if (!animId) animId = requestAnimationFrame(loop);
    }

    window.BeansScene = { pour: startPour, clearBowl };
  }

  function initUI() {
    document.querySelectorAll('.btn-plus').forEach(btn => {
      btn.addEventListener('click', () => {
        const bean = btn.dataset.bean;
        if (!bean) return;
        const prev = state.grams[bean] || 0;
        const add = Math.min(10, 250 - prev);
        if (add <= 0) return;
        state.grams[bean] = prev + add;
        updateTotalGrams();
        targetWeight = state.totalGrams;
        displayedWeight = state.totalGrams;
        updateScaleDOM();
        updateGramDisplays();
        updateSummary();
        updateCheckout();
        const n = Math.max(1, Math.round((add / 10) * BEANS_PER_10G));
        if (window.BeansScene && window.BeansScene.pour) {
          window.BeansScene.pour(bean, add, n);
        }
      });
    });

    document.querySelectorAll('.btn-minus').forEach(btn => {
      btn.addEventListener('click', () => {
        const bean = btn.dataset.bean;
        if (!bean) return;
        state.grams[bean] = Math.max(0, (state.grams[bean] || 0) - 10);
        tickScaleAndSummary();
      });
    });

    document.querySelectorAll('.grind-opt').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.grind-opt').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.grind = btn.dataset.grind || 'whole';
      });
    });

    const bc = document.getElementById('btnCheckout');
    if (bc) bc.addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('checkout')?.scrollIntoView({ behavior: 'smooth' });
    });

    const bp = document.getElementById('btnPlaceOrder');
    if (bp) bp.addEventListener('click', () => {
      if (state.totalGrams <= 0) {
        alert('أضف حبوباً إلى مزيجك قبل تأكيد الطلب.');
        return;
      }
      const grindAr = { whole: 'حبوب كاملة', fine: 'ناعم', medium: 'متوسط', coarse: 'خشن' }[state.grind] || state.grind;
      alert(`تم تأكيد الطلب! مزيجك ${state.totalGrams}غ (${grindAr}) في الطريق. شكراً لك.`);
    });
  }

  function init() {
    initBeans();
    initUI();
    tickScaleAndSummary();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
