let expression = '';
let lastResult = '';
let soundEnabled = true;
let history = JSON.parse(localStorage.getItem('calc_history')) || [];

const formulaDisplay = document.getElementById('formula-display');
const previewDisplay = document.getElementById('preview-display');
const audioToggle = document.getElementById('audio-toggle');
const copyBtn = document.getElementById('copy-btn');
const copyToast = document.getElementById('copy-toast');
const historyToggle = document.getElementById('history-toggle');
const historyDrawer = document.getElementById('history-drawer');
const historyList = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history-btn');
const keypad = document.querySelector('.keypad');

function playClickSound() {
  if (!soundEnabled) return;
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.05);
    
    gain.gain.setValueAtTime(0.015, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.05);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
  } catch (error) {
    console.warn('Web Audio API is not supported or was blocked by browser autoplay rules.');
  }
}

function formatForScreen(expr) {
  if (!expr) return '';
  return expr
    .replace(/\*/g, ' × ')
    .replace(/\//g, ' ÷ ')
    .replace(/-/g, ' − ')
    .replace(/\+/g, ' + ')
    .replace(/%/g, ' % ');
}

function evaluateExpression(exprString) {
  if (!exprString) return '';
  
  let formatted = exprString.replace(/([0-9.]+)(%)/g, '($1/100)');
  
  if (!/^[0-9+\-*/().\s]+$/.test(formatted)) {
    return 'Error';
  }
  
  try {
    const rawResult = new Function(`return (${formatted})`)();
    
    if (rawResult === Infinity || rawResult === -Infinity) {
      return 'Error: Div by 0';
    }
    if (isNaN(rawResult)) {
      return 'Error';
    }
    
    return parseFloat(rawResult.toFixed(10)).toString();
  } catch (e) {
    return 'Error';
  }
}

function updateDisplay() {
  formulaDisplay.textContent = formatForScreen(expression);
  
  setTimeout(() => {
    formulaDisplay.scrollLeft = formulaDisplay.scrollWidth;
  }, 10);

  if (!expression) {
    previewDisplay.textContent = '0';
    previewDisplay.classList.remove('final-result');
    return;
  }

  let cleanPreviewExpr = expression.trim();
  while (cleanPreviewExpr && /[+\-*/]$/.test(cleanPreviewExpr)) {
    cleanPreviewExpr = cleanPreviewExpr.slice(0, -1).trim();
  }

  if (!cleanPreviewExpr) {
    previewDisplay.textContent = '0';
  } else {
    const resultPreview = evaluateExpression(cleanPreviewExpr);
    previewDisplay.textContent = (resultPreview === 'Error' || resultPreview.includes('Div by 0')) ? '' : resultPreview;
  }
}

function appendInput(char) {
  const isOperator = ['+', '-', '*', '/', '%'].includes(char);
  const lastChar = expression.slice(-1);

  if (char === '.') {
    const lastNumberGroup = expression.split(/[+\-*/%]/).pop();
    if (lastNumberGroup.includes('.')) return;
  }

  if (isOperator) {
    if (!expression) {
      if (char === '-') expression = '-';
      return;
    }
    
    if (['+', '-', '*', '/'].includes(lastChar)) {
      if (char === '-' && (lastChar === '*' || lastChar === '/')) {
        expression += char;
      } else {
        expression = expression.slice(0, -1) + char;
      }
    } else {
      expression += char;
    }
  } else {
    expression += char;
  }
}

function toggleSign() {
  if (!expression) return;
  
  const lastNumRegex = /(-?[0-9.]+)$/;
  const match = expression.match(lastNumRegex);
  
  if (match) {
    const lastNum = match[1];
    let invertedNum = lastNum.startsWith('-') ? lastNum.slice(1) : '-' + lastNum;
    expression = expression.replace(lastNumRegex, invertedNum);
  }
}

function handleInput(val) {
  playClickSound();

  if (lastResult) {
    const isOperator = ['+', '-', '*', '/', '%'].includes(val);
    if (!isOperator && val !== '=') {
      expression = '';
      previewDisplay.classList.remove('final-result');
    }
    lastResult = '';
  }

  if (val === 'clear') {
    expression = '';
    previewDisplay.textContent = '0';
    previewDisplay.classList.remove('final-result');
  } else if (val === 'backspace') {
    expression = expression.trim().slice(0, -1);
  } else if (val === 'negate') {
    toggleSign();
  } else if (val === '=') {
    if (!expression) return;
    const finalVal = evaluateExpression(expression);
    
    if (finalVal !== 'Error' && !finalVal.includes('Div by 0')) {
      saveHistory(expression, finalVal);
    }
    
    previewDisplay.textContent = finalVal;
    previewDisplay.classList.add('final-result');
    expression = finalVal;
    lastResult = finalVal;
    return;
  } else {
    appendInput(val);
  }

  updateDisplay();
}

function saveHistory(expr, res) {
  history.unshift({ expr: formatForScreen(expr), rawExpr: expr, res });
  if (history.length > 20) history.pop();
  localStorage.setItem('calc_history', JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  if (history.length === 0) {
    historyList.innerHTML = `<div class="empty-history"><span>No history yet</span></div>`;
    return;
  }

  historyList.innerHTML = history.map(item => `
    <div class="history-item" data-expr="${item.rawExpr}" data-res="${item.res}">
      <div class="history-expr">${item.expr}</div>
      <div class="history-res">${item.res}</div>
    </div>
  `).join('');

  document.querySelectorAll('.history-item').forEach(item => {
    item.addEventListener('click', () => {
      playClickSound();
      expression = item.getAttribute('data-expr');
      updateDisplay();
      previewDisplay.textContent = item.getAttribute('data-res');
      previewDisplay.classList.add('final-result');
      lastResult = item.getAttribute('data-res');
    });
  });
}

keypad.addEventListener('click', (e) => {
  const button = e.target.closest('.key-btn');
  if (button) handleInput(button.getAttribute('data-val'));
});

const keyMap = {
  '0': 'key-0', '1': 'key-1', '2': 'key-2', '3': 'key-3',
  '4': 'key-4', '5': 'key-5', '6': 'key-6', '7': 'key-7',
  '8': 'key-8', '9': 'key-9', '.': 'key-decimal',
  '+': 'key-add', '-': 'key-subtract', '*': 'key-multiply',
  '/': 'key-divide', '%': 'key-mod',
  'Enter': 'key-equals', '=': 'key-equals',
  'Backspace': 'key-backspace',
  'Escape': 'key-clear', 'c': 'key-clear', 'C': 'key-clear'
};

document.addEventListener('keydown', (e) => {
  const btnId = keyMap[e.key];
  if (btnId) {
    e.preventDefault();
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.classList.add('active-key');
      handleInput(btn.getAttribute('data-val'));
      setTimeout(() => btn.classList.remove('active-key'), 100);
    }
  }
});

audioToggle.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  audioToggle.classList.toggle('active', soundEnabled);
  playClickSound();
});

copyBtn.addEventListener('click', () => {
  playClickSound();
  const value = previewDisplay.textContent || formulaDisplay.textContent || '0';
  navigator.clipboard.writeText(value).then(() => {
    copyToast.classList.add('show');
    setTimeout(() => copyToast.classList.remove('show'), 1500);
  });
});

historyToggle.addEventListener('click', () => {
  playClickSound();
  historyDrawer.classList.toggle('open');
  historyToggle.classList.toggle('active');
});

clearHistoryBtn.addEventListener('click', () => {
  playClickSound();
  history = [];
  localStorage.removeItem('calc_history');
  renderHistory();
});

document.addEventListener('click', (e) => {
  if (!historyDrawer.contains(e.target) && !historyToggle.contains(e.target) && historyDrawer.classList.contains('open')) {
    historyDrawer.classList.remove('open');
    historyToggle.classList.remove('active');
  }
});

renderHistory();
updateDisplay();
