/* main.js — wires ScrollTrigger to the 3D scene, drives the rail + reveals */
(function(){
  const canvas = document.getElementById('c');
  if(!canvas) return;

  // Init scene
  HealthScene.init(canvas);

  // Loader off after a beat
  window.addEventListener('load', ()=>{
    setTimeout(()=>{
      const l = document.getElementById('loader');
      if(l) l.classList.add('gone');
      setTimeout(()=>{ if(l) l.remove(); }, 900);
    }, 400);
  });

  // Register plugin
  if(window.gsap && window.ScrollTrigger){
    gsap.registerPlugin(ScrollTrigger);
  }

  // Main scroll driver — the entire page maps to progress 0..1
  const st = ScrollTrigger.create({
    trigger: 'main.scroll-wrap',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self){
      HealthScene.update(self.progress);
      // Rail active state
      const chapters = 5;
      const idx = Math.min(chapters-1, Math.floor(self.progress * chapters));
      document.querySelectorAll('.rail li').forEach((li,i)=>{
        li.classList.toggle('active', i === idx);
      });
    }
  });

  // Reveal-on-scroll for content blocks
  const revealSel = ['.lockup > *', '.section-head > *', '.prog', '.doc-card > *', '.tmns blockquote', '.cta-block > *', '.foot-grid > div'];
  revealSel.forEach(sel=>{
    document.querySelectorAll(sel).forEach(el=>{
      gsap.fromTo(el,
        { y: 40, opacity: 0 },
        {
          y: 0, opacity: 1, duration: 0.9, ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            toggleActions: 'play none none reverse'
          }
        }
      );
    });
  });

  // Parallax on hero headline
  gsap.to('.headline', {
    yPercent: -18, ease:'none',
    scrollTrigger: { trigger:'#scene-0', start:'top top', end:'bottom top', scrub:true }
  });

  // Programs grid: subtle 3D tilt on hover
  document.querySelectorAll('.prog').forEach(card=>{
    card.addEventListener('mousemove', e=>{
      const r = card.getBoundingClientRect();
      const dx = (e.clientX - r.left)/r.width - 0.5;
      const dy = (e.clientY - r.top)/r.height - 0.5;
      card.style.transform = `translateY(-6px) rotateX(${-dy*8}deg) rotateY(${dx*10}deg)`;
    });
    card.addEventListener('mouseleave', ()=>{
      card.style.transform = '';
    });
  });

  // Animation loop
  function tick(){
    HealthScene.tick();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // Resize with debounce
  let rTO;
  window.addEventListener('resize', ()=>{
    clearTimeout(rTO);
    rTO = setTimeout(()=>{ HealthScene.resize(); ScrollTrigger.refresh(); }, 120);
  });
})();
