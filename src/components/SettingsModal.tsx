import React, { useState } from 'react';
import { Download, Monitor, Moon, Sun, Trash2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ThemePreference, useGameStore } from '../store/useGameStore';
import { Button, Modal } from './ui/Primitives';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const { settings, updateSettings, resetAllProgress } = useGameStore();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [confirmReset, setConfirmReset] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  const themes: { value: ThemePreference; label: string; icon: React.ReactNode }[] = [
    { value: 'system', label: 'System', icon: <Monitor className="w-4 h-4" /> },
    { value: 'light', label: 'Light', icon: <Sun className="w-4 h-4" /> },
    { value: 'dark', label: 'Dark', icon: <Moon className="w-4 h-4" /> },
  ];

  const ToggleRow: React.FC<{
    label: string;
    description: string;
    checked: boolean;
    onChange: (next: boolean) => void;
  }> = ({ label, description, checked, onChange }) => (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-[#ECE9E0] dark:border-[#2A313C] last:border-b-0">
      <div>
        <div className="text-sm font-semibold">{label}</div>
        <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B4C7E] ${
          checked ? 'bg-[#2B4C7E] dark:bg-[#4F7AC2]' : 'bg-[#D6D3C9] dark:bg-[#323A46]'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform duration-150 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );

  return (
    <Modal open={open} onClose={onClose} title="Settings">
      <div className="space-y-5">
        {/* Theme Selector */}
        <div>
          <span className="text-sm font-semibold block mb-2">Appearance</span>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
            {themes.map((t) => {
              const active = settings.theme === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => updateSettings({ theme: t.value })}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-sm font-medium border min-h-[44px] cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#2B4C7E] text-white border-[#2B4C7E] dark:bg-[#4F7AC2] dark:border-[#4F7AC2]'
                      : 'bg-[#F7F6F2] text-[#171A1F] border-[#E6E3DA] hover:bg-[#ECE9E0] dark:bg-[#13171D] dark:text-[#F1F3F6] dark:border-[#2A313C]'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Toggles */}
        <div>
          <ToggleRow
            label="Sound effects"
            description="Soft chimes when stepping, reaching checkpoints, and solving"
            checked={settings.soundEnabled}
            onChange={(soundEnabled) => updateSettings({ soundEnabled })}
          />
          <ToggleRow
            label="Haptic feedback"
            description="Short vibration cues on supported mobile devices"
            checked={settings.hapticsEnabled}
            onChange={(hapticsEnabled) => updateSettings({ hapticsEnabled })}
          />
          <ToggleRow
            label="Reduced motion"
            description="Disable pulse, shake, and celebratory animations"
            checked={settings.reducedMotion}
            onChange={(reducedMotion) => updateSettings({ reducedMotion })}
          />
          <ToggleRow
            label="Color-blind safe palette"
            description="High-contrast Okabe-Ito path hues with distinct checkpoint shapes"
            checked={settings.colorBlindMode}
            onChange={(colorBlindMode) => updateSettings({ colorBlindMode })}
          />
        </div>

        {/* PWA Install Prompt */}
        {!isInstalled && (isInstallable || isIOS) && (
          <div className="p-3.5 rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#2A313C] flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Install Daily Path</div>
              <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">
                Play offline from your home screen
              </div>
            </div>
            {isInstallable ? (
              <Button variant="primary" size="sm" onClick={install}>
                <Download className="w-4 h-4" />
                Install
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowIosGuide((v) => !v)}
              >
                How to install
              </Button>
            )}
          </div>
        )}

        {showIosGuide && (
          <p className="text-xs text-[#555E6B] dark:text-[#9AA5B5] bg-[#F7F6F2] dark:bg-[#13171D] p-3 rounded-xl">
            In Safari, tap the Share button in the toolbar, then choose “Add to Home Screen”.
          </p>
        )}

        {/* Reset Progress with confirmation */}
        <div className="pt-3 border-t border-[#ECE9E0] dark:border-[#2A313C]">
          {!confirmReset ? (
            <Button
              variant="ghost"
              size="sm"
              className="text-[#DC2626] dark:text-[#F87171]"
              onClick={() => setConfirmReset(true)}
            >
              <Trash2 className="w-4 h-4" />
              Reset all progress
            </Button>
          ) : (
            <div className="p-3.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 space-y-3">
              <p className="text-xs font-medium text-[#171A1F] dark:text-[#F1F3F6]">
                This permanently clears your local streak, solved history, and saved times.
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    resetAllProgress();
                    setConfirmReset(false);
                    onClose();
                  }}
                >
                  Confirm Reset
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
