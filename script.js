(function(){
  // --- Helper functions ---
  const $ = (sel, root=document) => root.querySelector(sel);
  const byId = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const PAGE_SIZE = 5;
  const PREVIEW_LIMIT = 5; // free preview limit

  const normalize = s => String(s||'').toLowerCase().trim();
  const chunk = (arr, size) => {
    const out = [];
    for(let i=0;i<arr.length;i+=size) out.push(arr.slice(i,i+size));
    return out;
  };

  function setYear(){
    document.querySelectorAll("#year").forEach(el => el.textContent = new Date().getFullYear());
  }

  function getAllQuestions(){
    if(!window.questions || typeof window.questions!=='object') return [];
    const out = [];
    for(const [courseName, courseObj] of Object.entries(window.questions)){
      (courseObj.questions||[]).forEach(q=>{
        out.push({...q, course:courseName});
      });
    }
    return out;
  }

  const DEFAULT_COURSES = [
    "Anatomy and Physiology",
    "Clinical Skills", 
    "Symptomatology",
    "Immunity & Immunization"
  ];

  // --- Dashboard ---
  function initDashboard(){
    const list = byId('coursesList');
    if(!list) return;

    const allQuestions = getAllQuestions();
    const courses = allQuestions.length > 0 ? 
                    Object.keys(allQuestions.reduce((acc,q)=>{ acc[q.course]=1; return acc; },{})) 
                    : DEFAULT_COURSES;

    courses.forEach(course=>{
      const card = document.createElement('div');
      card.className = 'card course-card';
      card.innerHTML = `
        <div class="title">${course}</div>
        <div class="actions">
          <a class="btn btn-dynamic" href="cost.html?course=${encodeURIComponent(course)}&type=mcq">MCQ</a>
          <a class="btn btn-dynamic" href="cost.html?course=${encodeURIComponent(course)}&type=theory">Theory</a>
          <a class="btn btn-dynamic" href="cost.html?course=${encodeURIComponent(course)}&type=fill-in-the-blank">Fill in the Blanks</a>
          <a class="btn btn-outline" href="cost.html?course=${encodeURIComponent(course)}&type=all">All Types</a>
        </div>
      `;
      list.appendChild(card);
    });

    setYear();
  }

  // --- Quiz ---
  function initQuiz(){
    const wrap = byId('questionsWrap');
    if(!wrap) return;

    if(!window.questions || typeof window.questions!=='object'){
      wrap.innerHTML = '<p>Loading questions... Please ensure questions.js is loaded.</p>';
      return;
    }

    const course = params.get('course')||'';
    const typeParam = (params.get('type')||'all').toLowerCase();
    byId('courseTitle').textContent = course||'All Courses';
    byId('typeLabel').textContent = typeParam==='all'?'All Types':typeParam.toUpperCase();

    let allQuestions = getAllQuestions().filter(q=> course?q.course===course:true);
    if(typeParam!=='all') allQuestions = allQuestions.filter(q=>q.type.toLowerCase()===typeParam);

    const isPaid = localStorage.getItem("isPaid") === "true";
    if(!isPaid) allQuestions = allQuestions.slice(0, PREVIEW_LIMIT);

    if(allQuestions.length===0){
      wrap.innerHTML = '<p>No questions found.</p>';
      return;
    }

    const pages = chunk(allQuestions, PAGE_SIZE);
    let pageIndex = 0;

    function renderPage(){
      const isPaid = localStorage.getItem("isPaid") === "true";
      const questionsToRender = isPaid ? allQuestions : allQuestions.slice(0, PREVIEW_LIMIT);
      const pages = chunk(questionsToRender, PAGE_SIZE);
      const page = pages[pageIndex] || [];
      wrap.innerHTML = '';

      page.forEach((q,i)=>{
        const qEl = document.createElement('div');
        qEl.className = 'q-item';
        const qNum = pageIndex*PAGE_SIZE + i + 1;
        let inputHtml = '';

        if(q.type==='mcq'){
          inputHtml = (q.options||[]).map((opt,idx)=>`
            <label class="option">
              <input type="radio" name="q_${q.id}" value="${opt}" data-index="${idx}"> ${opt}
            </label>
          `).join('');
        } else if(q.type==='fill-in-the-blank'||q.type==='fill'){
          inputHtml = `<input class="input" type="text" data-qid="${q.id}" placeholder="Type your answer...">`;
        } else if(q.type==='theory'){
          inputHtml = `<textarea class="textarea" data-qid="${q.id}" placeholder="Write your answer..." rows="4"></textarea>`;
        }

        qEl.innerHTML = `<div class="q-title">${qNum}. ${q.question}</div>${inputHtml}<div class="feedback muted" id="fb_${q.id}"></div>`;
        wrap.appendChild(qEl);
      });

      byId('btnPrev').style.display = pageIndex>0?'inline-flex':'none';
      byId('btnNext').style.display = pageIndex<pages.length-1?'inline-flex':'none';
      byId('btnFinish').style.display = pageIndex===pages.length-1?'inline-flex':'none';

      // Show Pay button for unpaid users at last preview page
      const actionsEl = document.querySelector(".actions");
      const existingPayBtn = actionsEl.querySelector(".pay-btn");
      if(!isPaid && pageIndex===pages.length-1 && !existingPayBtn){
        const payBtn = document.createElement("button");
        payBtn.textContent = "💳 Pay to Continue";
        payBtn.className = "btn btn-dynamic pay-btn";
        payBtn.addEventListener("click", () => {
          window.PQPay.initiate(() => {
            renderPage(); // Refresh questions after payment
          });
        });
        actionsEl.appendChild(payBtn);
        byId('btnNext').style.display = 'none';
        byId('btnFinish').style.display = 'none';
      }
    }

    function gradePage(){
      const page = pages[pageIndex] || [];
      page.forEach(q=>{
        const fb = byId(`fb_${q.id}`);
        let correct=false;
        let userAnswer='';

        if(q.type==='mcq'){
          const chosen = wrap.querySelector(`input[name="q_${q.id}"]:checked`);
          if(chosen){
            userAnswer = chosen.value;
            if(q.answer && normalize(chosen.value)===normalize(q.answer)) correct=true;
            else if(typeof q.correct==='number' && q.options[q.correct] && normalize(chosen.value)===normalize(q.options[q.correct])) correct=true;
          }
        } else if(q.type==='fill-in-the-blank'||q.type==='fill'){
          const input = wrap.querySelector(`[data-qid="${q.id}"]`);
          if(input) userAnswer = input.value;
          const expected = Array.isArray(q.answer)? q.answer.map(normalize) : [normalize(q.answer)];
          correct = expected.some(ans => normalize(userAnswer)===ans);
        } else if(q.type==='theory'){
          const input = wrap.querySelector(`[data-qid="${q.id}"]`);
          if(input) userAnswer = input.value;
          if(Array.isArray(q.keywords) && q.keywords.length && userAnswer.trim()){
            const val = normalize(userAnswer);
            correct = q.keywords.some(k => val.includes(normalize(k)));
            fb.innerHTML = correct ? "✅ Good attempt" : `⚠️ Needs review<br><small>Suggested keywords: ${q.keywords.join(', ')}</small>`;
            fb.className = `feedback ${correct?'ok':'pending'}`;
            return;
          }
        }

        fb.innerHTML = correct ? `Correct ✅ <br><small>Answer: ${q.answer || (q.options && q.options[q.correct]) || ''}</small>` : 
                               `Wrong ❌ <br><small>Correct: ${q.answer || (q.options && q.options[q.correct]) || ''}</small>`;
        fb.className = correct?"feedback ok":"feedback no";
      });
    }

    function finishQuiz(){
      byId('finalWrap').classList.remove('hidden');
      wrap.style.display = 'none';
      document.querySelector('.quiz-head').style.display = 'none';
      document.querySelector('.actions').style.display = 'none';
    }

    byId('btnSubmitPage').addEventListener('click', gradePage);
    byId('btnNext').addEventListener('click', ()=>{ pageIndex++; renderPage(); });
    byId('btnPrev').addEventListener('click', ()=>{ pageIndex--; renderPage(); });
    byId('btnFinish').addEventListener('click', finishQuiz);

    renderPage();
    setYear();
  }

  document.addEventListener('DOMContentLoaded', ()=>{
    initDashboard();
    initQuiz();
  });
})();