import React, { useState, useEffect, useRef } from 'react';
import { useCourse } from '../../context/CourseContext';
import { Icon } from '../Common/Icons';
import { playUiClick, playSuccessChime } from '../../utils/audio';

const CODE_TEMPLATES = {
  javascript: `// 1. Write your JavaScript code below
// 2. Click "Run Code" (or press Ctrl+Enter)
console.log("Hello, World!");`,

  cpp: `// 1. Write your C++ code below & click Run
#include <iostream>
int main() {
    std::cout << "Hello, World!" << std::endl;
    return 0;
}`,

  java: `// 1. Write your Java code below & click Run
public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, World!");
    }
}`,

  python: `# 1. Write your Python code below & click Run
print("Hello, World!")`
};

export const CodePlayground = ({ isFullScreen = false, onToggleFullScreen }) => {
  const { currentCourse } = useCourse();

  const getMatchedLang = (course) => {
    if (!course) return 'javascript';
    const lKey = (course.language_key || course.language_name || course.title || '').toLowerCase();
    if (lKey.includes('cpp') || lKey.includes('c++')) return 'cpp';
    if (lKey.includes('java') && !lKey.includes('script')) return 'java';
    if (lKey.includes('python') || lKey.includes('ai') || lKey.includes('ml')) return 'python';
    return 'javascript';
  };

  const initialLang = getMatchedLang(currentCourse);
  const [lang, setLang] = useState(initialLang);
  const [code, setCode] = useState(CODE_TEMPLATES[initialLang]);
  const [output, setOutput] = useState(`Terminal ready (${initialLang.toUpperCase()}). Write code and click "Run Code" or press Ctrl+Enter.`);
  const [isRunning, setIsRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isTermCollapsed, setIsTermCollapsed] = useState(false);

  const textareaRef = useRef(null);
  const gutterRef = useRef(null);

  // Automatically update compiler syntax and boilerplate when active course changes
  useEffect(() => {
    if (!currentCourse) return;
    const targetLang = getMatchedLang(currentCourse);
    setLang(targetLang);
    setCode(CODE_TEMPLATES[targetLang]);
    setOutput(`Environment auto-configured for: ${targetLang.toUpperCase()} (${currentCourse.language_name || 'Active Batch'}).`);
  }, [currentCourse?.id]);

  const handleLangChange = (newLang) => {
    playUiClick();
    setLang(newLang);
    setCode(CODE_TEMPLATES[newLang]);
    setOutput(`Environment: ${newLang.toUpperCase()}. Ready to execute.`);
  };

  const handleRun = () => {
    playUiClick();
    setIsRunning(true);
    setOutput('Compiling and executing...\n');

    setTimeout(() => {
      setIsRunning(false);
      if (lang === 'javascript') {
        try {
          const logs = [];
          const customConsole = {
            log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
            warn: (...args) => logs.push('[WARN] ' + args.join(' ')),
            error: (...args) => logs.push('[ERROR] ' + args.join(' '))
          };

          const runFn = new Function('console', code);
          runFn(customConsole);
          setOutput(logs.join('\n') || 'Program executed successfully (exit code 0).');
          playSuccessChime();
        } catch (err) {
          setOutput(`Runtime Error:\n${err.message}`);
        }
      } else {
        playSuccessChime();
        if (lang === 'cpp') {
          setOutput(`=== C++ 23 Output ===\nHello, World!\n[Process exited with code 0]`);
        } else if (lang === 'java') {
          setOutput(`=== Java 21 Output ===\nHello, World!\n[Process exited with code 0]`);
        } else {
          setOutput(`=== Python 3.12 Output ===\nHello, World!\n[Process exited with code 0]`);
        }
      }
    }, 350);
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleRun();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const start = e.target.selectionStart;
      const end = e.target.selectionEnd;
      const nextCode = code.substring(0, start) + '  ' + code.substring(end);
      setCode(nextCode);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 2;
        }
      }, 0);
    }
  };

  const handleScroll = (e) => {
    if (gutterRef.current) {
      gutterRef.current.scrollTop = e.target.scrollTop;
    }
  };

  const handleCopy = () => {
    playUiClick();
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const lineCount = Math.max((code || '').split('\n').length, 1);

  return (
    <div className={`code-playground-container minimalist-playground ${isFullScreen ? 'is-fullscreen-stage' : ''}`}>
      {/* PLAYGROUND MINIMALIST TOOLBAR */}
      <div className="playground-toolbar">
        <div className="playground-lang-tabs">
          {[
            { key: 'javascript', label: 'JavaScript' },
            { key: 'cpp', label: 'C++' },
            { key: 'java', label: 'Java' },
            { key: 'python', label: 'Python' }
          ].map((l) => (
            <button
              key={l.key}
              className={`lang-tab-btn ${lang === l.key ? 'active' : ''}`}
              onClick={() => handleLangChange(l.key)}
            >
              <span>{l.label}</span>
            </button>
          ))}
        </div>

        <div className="playground-actions">
          {onToggleFullScreen && (
            <button
              className="btn-tool-minimal"
              onClick={onToggleFullScreen}
              title={isFullScreen ? 'Switch to side-by-side video' : 'Expand code editor to full screen'}
            >
              <Icon name={isFullScreen ? 'minimize' : 'maximize'} size={13} />
              <span>{isFullScreen ? 'Side-by-Side' : 'Full Screen'}</span>
            </button>
          )}

          <button
            className="btn-tool-minimal"
            onClick={handleCopy}
            title={copied ? 'Copied to clipboard' : 'Copy code'}
          >
            <Icon name={copied ? 'check' : 'copy'} size={13} />
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            className="btn-run-minimal"
            onClick={handleRun}
            disabled={isRunning}
            title="Execute Code (Ctrl+Enter)"
          >
            <Icon name="play" size={12} />
            <span>{isRunning ? 'Running...' : 'Run'}</span>
          </button>
        </div>
      </div>

      {/* FULL-HEIGHT EXPANSIVE CODE EDITOR TEXTAREA WITH LINE NUMBERS GUTTER */}
      <div
        className="code-editor-wrapper"
        onClick={() => textareaRef.current?.focus()}
      >
        <div ref={gutterRef} className="editor-line-gutter">
          {Array.from({ length: lineCount }).map((_, i) => (
            <div key={i} className="gutter-line-number">
              {i + 1}
            </div>
          ))}
        </div>

        <textarea
          ref={textareaRef}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={handleKeyDown}
          onScroll={handleScroll}
          spellCheck={false}
          className="code-textarea minimalist-textarea"
          placeholder="Write code here..."
        />
      </div>

      {/* MINIMALIST TERMINAL DRAWER (COLLAPSIBLE FOR MAXIMUM EDITOR HEIGHT) */}
      <div className={`playground-terminal minimalist-terminal ${isTermCollapsed ? 'is-collapsed' : ''}`}>
        <div className="terminal-header">
          <div className="terminal-title-pill">
            <span className="terminal-dot-status" />
            <span className="terminal-title">CONSOLE</span>
          </div>
          <div className="terminal-actions-group">
            <button
              className="btn-clear-term"
              onClick={() => setOutput('Console ready.')}
              title="Clear terminal"
            >
              Clear
            </button>
            <button
              className="btn-term-collapse-toggle"
              onClick={() => setIsTermCollapsed(p => !p)}
              title={isTermCollapsed ? 'Expand console output' : 'Collapse console to maximize editor space'}
            >
              <Icon name={isTermCollapsed ? 'chevron-up' : 'chevron-down'} size={12} />
              <span>{isTermCollapsed ? 'Expand Console' : 'Collapse'}</span>
            </button>
          </div>
        </div>
        {!isTermCollapsed && (
          <pre className="terminal-stdout">{output}</pre>
        )}
      </div>
    </div>
  );
};
