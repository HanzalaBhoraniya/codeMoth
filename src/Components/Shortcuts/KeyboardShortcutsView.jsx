import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../Common/Icons';
import { playUiClick } from '../../utils/audio';

export const KeyboardShortcutsView = () => {
  const navigate = useNavigate();

  const SHORTCUT_GROUPS = [
    {
      groupTitle: 'Global Navigation',
      icon: 'command',
      items: [
        {
          keys: ['Ctrl', 'K'],
          altKeys: ['⌘', 'K'],
          description: 'Open Deep Search and command palette from anywhere'
        },
        {
          keys: ['Esc'],
          description: 'Close active drawer, search palette, or dialog modals'
        }
      ]
    },
    {
      groupTitle: 'Lecture & Media Player',
      icon: 'play',
      items: [
        {
          keys: ['Space'],
          altKeys: ['K'],
          description: 'Play or pause video lecture'
        },
        {
          keys: ['←'],
          altKeys: ['J'],
          description: 'Skip backward 10 seconds'
        },
        {
          keys: ['→'],
          altKeys: ['L'],
          description: 'Skip forward 10 seconds'
        },
        {
          keys: ['↑'],
          description: 'Increase player volume by 5%'
        },
        {
          keys: ['↓'],
          description: 'Decrease player volume by 5%'
        },
        {
          keys: ['M'],
          description: 'Toggle audio mute / unmute'
        },
        {
          keys: ['F'],
          description: 'Toggle full-screen video mode'
        },
        {
          keys: ['T'],
          description: 'Toggle theater stage viewing mode'
        },
        {
          keys: ['P'],
          description: 'Toggle Picture-in-Picture floating player'
        },
        {
          keys: ['['],
          description: 'Decrease playback speed by 0.25x'
        },
        {
          keys: [']'],
          description: 'Increase playback speed by 0.25x'
        },
        {
          keys: ['N'],
          description: 'Advance to the next lecture in curriculum'
        },
        {
          keys: ['P'],
          description: 'Return to previous lecture in curriculum'
        }
      ]
    },
    {
      groupTitle: 'Code Playground & Compiler',
      icon: 'terminal',
      items: [
        {
          keys: ['Ctrl', 'Enter'],
          altKeys: ['⌘', 'Enter'],
          description: 'Run code in the browser execution sandbox'
        },
        {
          keys: ['Tab'],
          description: 'Indent code block by 2 spaces'
        },
        {
          keys: ['Ctrl', 'A'],
          altKeys: ['⌘', 'A'],
          description: 'Select all code in the current editor buffer'
        }
      ]
    }
  ];

  return (
    <div className="shortcuts-page-container">
      <div className="shortcuts-content-wrap">
        {/* HEADER */}
        <div className="shortcuts-page-header">
          <div className="shortcuts-header-icon-wrap">
            <Icon name="keyboard" size={28} />
          </div>
          <div>
            <h1 className="shortcuts-page-title">Keyboard Shortcuts</h1>
            <p className="shortcuts-page-sub">
              Quick keyboard commands to navigate, control video playback, and run code.
            </p>
          </div>
        </div>

        {/* SHORTCUT GROUPS */}
        <div className="shortcuts-groups-stack">
          {SHORTCUT_GROUPS.map((grp) => (
            <section key={grp.groupTitle} className="shortcuts-group-card">
              <div className="shortcuts-group-head">
                <Icon name={grp.icon} size={18} className="shortcuts-group-icon" />
                <h2 className="shortcuts-group-title">{grp.groupTitle}</h2>
              </div>

              <div className="shortcuts-items-table">
                {grp.items.map((item, idx) => (
                  <div key={idx} className="shortcut-row">
                    <span className="shortcut-description">{item.description}</span>
                    <div className="shortcut-keys-cluster">
                      <div className="keys-combo">
                        {item.keys.map((k, kIdx) => (
                          <React.Fragment key={kIdx}>
                            <kbd className="shortcut-key-badge">{k}</kbd>
                            {kIdx < item.keys.length - 1 && <span className="key-plus">+</span>}
                          </React.Fragment>
                        ))}
                      </div>
                      {item.altKeys && (
                        <>
                          <span className="key-or">or</span>
                          <div className="keys-combo">
                            {item.altKeys.map((ak, akIdx) => (
                              <React.Fragment key={akIdx}>
                                <kbd className="shortcut-key-badge">{ak}</kbd>
                                {akIdx < item.altKeys.length - 1 && <span className="key-plus">+</span>}
                              </React.Fragment>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
