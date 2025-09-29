const QUESTION_LIMIT = 5;

let questions = [];
let currentQuestionIndex = 0;
let score = 0;
let answers = [];
let isPaid = localStorage.getItem("isPaid") === "true";

// Load questions based on selected course or shuffled mode
function loadQuestions() {
  try {
    let selectedCourse = localStorage.getItem("selectedCourse") || "shuffled";
    let isShuffled = localStorage.getItem("isShuffled") === "true";

    console.log(`Loading questions for course: ${selectedCourse}`);
    console.log(`Is shuffled mode: ${isShuffled}`);

    if (typeof questionsData !== "object" || questionsData === null) {
      throw new Error("questionsData not defined. Ensure question.js is loaded.");
    }

    if (selectedCourse === "shuffled" || isShuffled) {
      // Merge all questions for shuffle mode
      questions = [];
      Object.values(questionsData).forEach(courseQuestions => {
        if (Array.isArray(courseQuestions)) {
          questions = questions.concat(courseQuestions);
        }
      });

      // Shuffle
      for (let i = questions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [questions[i], questions[j]] = [questions[j], questions[i]];
      }
    } else {
      // Use single course
      if (!questionsData[selectedCourse]) {
        throw new Error(`No questions found for course "${selectedCourse}"`);
      }
      questions = questionsData[selectedCourse];
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error(`No questions available for course: ${selectedCourse}`);
    }

    // Normalize question data: ensure 'correct' is a number, convert from 'answer' if needed
    questions.forEach(question => {
      if (question.answer !== undefined) {
        question.correct = Number(question.answer);
        delete question.answer;
      } else if (typeof question.correct === 'string') {
        question.correct = Number(question.correct);
      }
    });

    // Initialize answers
    answers = new Array(questions.length).fill(null);

    console.log(`Loaded ${questions.length} questions`);
    document.getElementById("loading").classList.add("hidden");
    document.getElementById("quiz-container").classList.remove("hidden");

    loadQuestion(); // Show the first set of questions
  } catch (error) {
    console.error("Error loading questions:", error);
    alert("Failed to load questions. Check console for details.");
  }
}

// Show up to 5 questions at once
function loadQuestion() {
  const quizContainer = document.getElementById("quiz-container");
  const paymentContainer = document.getElementById("payment-container");
  const questionsDiv = document.getElementById("questions");

  if (!isPaid && currentQuestionIndex >= QUESTION_LIMIT) {
    quizContainer.classList.add("hidden");
    paymentContainer.classList.remove("hidden");
    return;
  }

  // Update global isPaid status
  isPaid = localStorage.getItem("isPaid") === "true";

  // Display up to 5 questions starting from currentQuestionIndex
  const endIndex = Math.min(currentQuestionIndex + QUESTION_LIMIT, questions.length);
  let html = '';

  for (let i = currentQuestionIndex; i < endIndex; i++) {
    const question = questions[i];
    const questionNumber = i + 1;

    html += `
      <div class="question-item" data-question-index="${i}">
        <div class="question-header">
          <span class="question-number">Question ${questionNumber} of ${questions.length}</span>
          ${!isPaid ? `<span class="question-limit">Free: ${Math.min(i + 1, QUESTION_LIMIT)} of ${QUESTION_LIMIT}</span>` : ""}
        </div>
        <p class="question-text">${question.question}</p>
        <div class="options">
          ${question.options
            .map(
              (option, idx) => `
              <div class="option" data-option-index="${idx}" onclick="selectOption(this, ${i}, ${idx})">
                <span class="option-letter">${String.fromCharCode(65 + idx)}</span>
                <span class="option-text">${option}</span>
              </div>`
            )
            .join("")}
        </div>
      </div>
    `;
  }

  questionsDiv.innerHTML = html;

  // Restore selections for already answered questions
  for (let i = currentQuestionIndex; i < endIndex; i++) {
    if (answers[i] !== null) {
      const selected = questionsDiv.querySelector(
        `[data-question-index="${i}"] [data-option-index="${answers[i]}"]`
      );
      if (selected) selected.classList.add("selected");
    }
  }

  // Hide navigation buttons since all questions are shown at once
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");
  if (prevBtn) prevBtn.classList.add("hidden");
  if (nextBtn) nextBtn.classList.add("hidden");

  // Show submit button only if all displayed questions are answered
  const submitBtn = document.getElementById("submit-btn");
  if (submitBtn) {
    const allAnswered = answers.slice(currentQuestionIndex, endIndex).every(answer => answer !== null);
    submitBtn.disabled = !allAnswered;
    submitBtn.style.opacity = allAnswered ? "1" : "0.5";
  }
}

// Select option for a specific question
function selectOption(element, questionIndex, optionIndex) {
  const options = element.parentElement.querySelectorAll(".option");
  options.forEach(opt => opt.classList.remove("selected"));
  element.classList.add("selected");

  answers[questionIndex] = optionIndex;

  // Update submit button state
  const endIndex = Math.min(currentQuestionIndex + QUESTION_LIMIT, questions.length);
  const allAnswered = answers.slice(currentQuestionIndex, endIndex).every(answer => answer !== null);
  const submitBtn = document.getElementById("submit-btn");
  if (submitBtn) {
    submitBtn.disabled = !allAnswered;
    submitBtn.style.opacity = allAnswered ? "1" : "0.5";
  }
}

// Submit Quiz
function submitQuiz() {
  // Calculate score for displayed questions
  score = 0;
  let wrongCount = 0;
  const endIndex = Math.min(currentQuestionIndex + QUESTION_LIMIT, questions.length);
  let incorrectListHtml = '';

  for (let i = currentQuestionIndex; i < endIndex; i++) {
    const selected = answers[i];
    const correct = questions[i].correct;
    const question = questions[i];

    if (selected === correct) {
      score++;
    } else {
      wrongCount++;
      const userAnswerText = question.options[selected] || 'None';
      const correctAnswerText = question.options[correct];
      const optionLetter = String.fromCharCode(65 + correct);

      incorrectListHtml += `
        <li>
          <div class="incorrect-question">${question.question}</div>
          <div class="incorrect-details">
            <div class="your-answer">Your Answer: ${String.fromCharCode(65 + selected)} - ${userAnswerText}</div>
            <div class="correct-answer">Correct Answer: ${optionLetter} - ${correctAnswerText}</div>
          </div>
        </li>
      `;
    }
  }

  document.getElementById("quiz-container").classList.add("hidden");
  document.getElementById("payment-container").classList.add("hidden");
  document.getElementById("results").classList.remove("hidden");

  const total = endIndex - currentQuestionIndex;
  document.getElementById("score").textContent = `You got ${score} correct and ${wrongCount} incorrect out of ${total}`;

  // Populate incorrect answers list
  const incorrectList = document.getElementById("incorrect-list");
  if (incorrectList) {
    incorrectList.innerHTML = incorrectListHtml;
  }

  // Optional: Add comment based on score
  const commentEl = document.getElementById("comment");
  if (commentEl) {
    if (score / total >= 0.8) {
      commentEl.textContent = "Great job!";
      commentEl.classList.add("good");
      commentEl.classList.remove("needs-improvement");
    } else {
      commentEl.textContent = "Needs improvement.";
      commentEl.classList.add("needs-improvement");
      commentEl.classList.remove("good");
    }
  }
}

// Continue Quiz (after viewing results)
function continueQuiz() {
  isPaid = localStorage.getItem("isPaid") === "true";
  if (!isPaid && currentQuestionIndex + QUESTION_LIMIT >= QUESTION_LIMIT) {
    document.getElementById("results").classList.add("hidden");
    document.getElementById("payment-container").classList.remove("hidden");
    return;
  }

  currentQuestionIndex += QUESTION_LIMIT;
  document.getElementById("results").classList.add("hidden");
  document.getElementById("quiz-container").classList.remove("hidden");
  loadQuestion();
}

// Retry Quiz
function retryQuiz() {
  currentQuestionIndex = 0;
  answers = new Array(questions.length).fill(null);
  score = 0;

  document.getElementById("results").classList.add("hidden");
  document.getElementById("quiz-container").classList.remove("hidden");

  loadQuestions();
}

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  console.log("Quiz page loaded");

  const selectedCourse = localStorage.getItem("selectedCourse");
  if (!selectedCourse) {
    console.error("No course selected, redirecting...");
    window.location.href = "indexx.html";
    return;
  }

  loadQuestions();
});