import React from 'react';
import { Icon } from '../Common/Icons';

export const KeyboardShortcutsView = () => {
  const SHORTCUT_GROUPS = [
    {
      groupTitle: 'Global Navigation & Chords',
      icon: 'command',
      items: [
        {
          keys: ['Ctrl', 'K'],
          altKeys: ['⌘', 'K'],
          description: 'Open command palette & deep lecture search (use ↑/↓ or Ctrl+N/P)'
        },
        {
          keys: ['?'],
          description: 'Open or close keyboard shortcuts guide'
        },
        {
          keys: ['G', 'H'],
          description: 'Jump to Home / All Courses'
        },
        {
          keys: ['G', 'R'],
          description: 'Resume your last active lecture'
        },
        {
          keys: ['G', 'K'],
          description: 'Open Keyboard Shortcuts'
        },
        {
          keys: ['G', ','],
          description: 'Open Settings'
        },
        {
          keys: ['Shift', 'T'],
          description: 'Cycle to the next theme'
        },
        {
          keys: ['Shift', 'A'],
          description: 'Toggle Auto-Cycle Themes on / off'
        },
        {
          keys: ['Alt', '←'],
          description: 'Go back to the previous page'
        },
        {
          keys: ['Ctrl', 'B'],
          altKeys: ['⌘', 'B'],
          description: 'Toggle curriculum sidebar (in course) or navigation drawer'
        },
        {
          keys: ['Alt', 'M'],
          description: 'Toggle the navigation drawer from anywhere'
        },
        {
          keys: ['Esc'],
          description: 'Close active modal, palette, drawer, or return from subpages'
        }
      ]
    },
    {
      groupTitle: 'Catalog & Course Grid',
      icon: 'layers',
      items: [
        {
          keys: ['/'],
          description: 'Focus course search (press ↓ or Enter to jump into cards)'
        },
        {
          keys: ['↑', '↓', '←', '→'],
          altKeys: ['H', 'J', 'K', 'L'],
          description: 'Move across course cards in 2D (↑ from row 1 returns to search)'
        },
        {
          keys: ['Enter'],
          altKeys: ['Space'],
          description: 'Open the focused course'
        },
        {
          keys: ['1'],
          altKeys: ['7'],
          description: 'Switch category tabs (1 All · 2–7 Tracks)'
        },
        {
          keys: ['S'],
          description: 'Cycle sort order (Default, In Progress, Most/Fewest Lessons, A–Z)'
        },
        {
          keys: ['R'],
          description: 'Resume last watched lecture directly from the catalog'
        },
        {
          keys: ['D'],
          description: 'Toggle the slide-out navigation drawer (↑/↓ or J/K to move)'
        }
      ]
    },
    {
      groupTitle: 'Course & Curriculum',
      icon: 'folder',
      items: [
        {
          keys: ['/'],
          description: 'Focus curriculum search (auto-opens sidebar if hidden; ↓ enters lessons)'
        },
        {
          keys: ['Ctrl', 'B'],
          altKeys: ['D'],
          description: 'Show or hide the curriculum sidebar'
        },
        {
          keys: ['C'],
          description: 'Mark current lecture complete / incomplete'
        },
        {
          keys: ['Shift', 'N'],
          description: 'Mark current lecture complete and advance to next'
        },
        {
          keys: ['Shift', 'D'],
          description: 'Download current video lecture (press again to cancel)'
        },
        {
          keys: ['↑', '↓'],
          altKeys: ['J', 'K'],
          description: 'Navigate focused curriculum lessons (Enter plays)'
        }
      ]
    },
    {
      groupTitle: 'Video Player',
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
          description: 'Skip backward (configured skip step, or 10s with J)'
        },
        {
          keys: ['→'],
          altKeys: ['L'],
          description: 'Skip forward (configured skip step, or 10s with L)'
        },
        {
          keys: ['↑'],
          altKeys: ['↓'],
          description: 'Increase or decrease player volume by 10%'
        },
        {
          keys: ['0'],
          altKeys: ['9'],
          description: 'Seek to 0%–90% of video duration'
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
          keys: ['I'],
          description: 'Toggle Picture-in-Picture floating player'
        },
        {
          keys: ['['],
          altKeys: [']'],
          description: 'Decrease or increase playback speed by 0.25x'
        },
        {
          keys: ['N'],
          description: 'Advance to next lecture in curriculum'
        },
        {
          keys: ['P'],
          description: 'Return to previous lecture in curriculum'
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
              Navigate, browse courses, filter curriculum, and control playback completely without a mouse.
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
