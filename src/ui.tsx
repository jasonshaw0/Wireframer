/**
 * Gemini UI Studio v3.0 - Plugin UI
 * Redesigned compact interface with advanced features
 * Features: Resize, Minimize, Dark/Light Theme, Tools Panel
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { GeminiService, getGeminiService } from './services/gemini';
import { PROMPT_TEMPLATES } from './prompts/system';
import { GEMINI_MODELS, type GeminiModelConfig } from './types/gemini';
import type {
    GeneratedUISchema,
    GeminiModel,
    HistoryItem,
    TemplateCategory,
    PluginMessage
} from './types/ui-schema';
import {
    IconSparkles, IconRefresh, IconEdit, IconKey, IconSettings,
    IconHistory, IconGrid, IconEye, IconEyeOff, IconX, IconWarning,
    IconCheck, IconTrash, IconCopy, IconDownload, IconChevronDown,
    IconChevronRight, IconPlus, IconLayers, IconZap, IconSliders,
    IconPalette, IconTarget, IconCode, IconBarChart, IconWand,
    IconLayout, IconMobile, IconMonitor, IconTablet, IconSun, IconMoon,
    IconForm, IconCard, IconNavigation, IconModal, IconList,
    IconDashboard, IconLanding, IconComponent, IconInfo, IconKeyboard, IconSave,
    IconMinimize, IconTools, IconImage, IconVariants, IconLightbulb,
    IconCircuit, IconFlowchart, IconMath, IconFix, IconScan, IconUpload
} from './components/icons';
import { ResizeHandle, MinimizedIcon } from './components/ResizeHandle';
import { processImage, handlePaste } from './services/vision';
import { SuggestionPill } from './components/SuggestionPill';

// ============================================================================
// Error Boundary
// ============================================================================

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; error: Error | null; errorInfo: React.ErrorInfo | null }> {
    constructor(props: { children: React.ReactNode }) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error: Error) {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        this.setState({ errorInfo });
        console.error("Uncaught error:", error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div style={{
                    padding: '24px',
                    height: '100vh',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    background: 'var(--bg-primary)',
                    color: 'var(--text-primary)'
                }}>
                    <div style={{ marginBottom: '16px', color: 'var(--danger)' }}>
                        <IconWarning size={48} />
                    </div>
                    <h2 style={{ marginBottom: '8px', fontSize: '18px', fontWeight: 600 }}>Something went wrong</h2>
                    <p style={{ marginBottom: '24px', color: 'var(--text-secondary)', fontSize: '14px', maxWidth: '300px' }}>
                        The plugin encountered an unexpected error.
                    </p>
                    <button
                        className="btn btn-primary"
                        onClick={() => {
                            this.setState({ hasError: false, error: null });
                            window.location.reload();
                        }}
                    >
                        <IconRefresh size={14} /> Reload Plugin
                    </button>
                    {this.state.error && (
                        <details style={{ marginTop: '24px', width: '100%', textAlign: 'left', background: 'var(--bg-secondary)', padding: '12px', borderRadius: '8px', fontSize: '12px', overflow: 'auto', maxHeight: '200px' }}>
                            <summary style={{ cursor: 'pointer', marginBottom: '8px', color: 'var(--text-secondary)' }}>Error Details</summary>
                            <pre style={{ margin: 0, whiteSpace: 'pre-wrap', color: 'var(--danger)' }}>
                                {this.state.error.toString()}
                            </pre>
                        </details>
                    )}
                </div>
            );
        }

        return this.props.children;
    }
}

// ============================================================================
// Types
// ============================================================================

interface AppState {
    apiKey: string;
    apiKeySet: boolean;
    prompt: string;
    model: GeminiModel;
    style: 'minimal' | 'modern' | 'playful' | 'corporate' | 'dark';
    platform: 'web' | 'mobile' | 'tablet' | 'responsive';
    colorScheme: 'light' | 'dark' | 'auto';
    isGenerating: boolean;
    error: string | null;
    history: HistoryItem[];
    activeTab: 'generate' | 'tools' | 'templates' | 'history' | 'settings';
    selectedCategory: TemplateCategory | 'all';
    lastSchema: GeneratedUISchema | null;
    refinementMode: boolean;
    lastNodeId: string | null;
    // UI state
    expandedSections: Record<string, boolean>;
    showAdvanced: boolean;
    // Window state
    isMinimized: boolean;
    windowSize: { width: number; height: number };
    theme: 'light' | 'dark' | 'auto';
    // Analytics
    totalGenerations: number;
    successRate: number;
    avgGenerationTime: number;
    // Quick actions
    selectedPreset: string | null;
    // Build Progress
    isBuilding: boolean;
    buildLog: { type: string; name: string; time: number }[];
    nodeCount: number;
    // Vision
    isDragging: boolean;
    importedImage: string | null; // Base64
    // Context
    selectionContext: { count: number; type: string; hasAutoLayout?: boolean; text?: string; name?: string } | null;
    // Settings
    settings: AppSettings;
}

export interface AppSettings {
    // General
    language: 'en' | 'es' | 'fr' | 'ja' | 'de';
    notifications: boolean;
    // AI
    defaultModel: GeminiModel;
    temperature: number;
    // Editor
    layerPrefix: string;
    autoLayoutStrictness: 'strict' | 'loose';
}

interface QuickPreset {
    id: string;
    name: string;
    icon: React.ReactNode;
    prompt: string;
    style?: string;
    platform?: string;
}

// ============================================================================
// Quick Presets
// ============================================================================

const QUICK_PRESETS: QuickPreset[] = [
    { id: 'login', name: 'Login', icon: <IconForm size={14} />, prompt: 'Create a modern login form with email and password fields, social login options, and forgot password link' },
    { id: 'card', name: 'Card', icon: <IconCard size={14} />, prompt: 'Create a product card with image, title, price, rating, and add to cart button' },
    { id: 'navbar', name: 'Nav', icon: <IconNavigation size={14} />, prompt: 'Create a navigation bar with logo, menu items, search, and user avatar' },
    { id: 'modal', name: 'Modal', icon: <IconModal size={14} />, prompt: 'Create a confirmation modal dialog with title, message, and action buttons' },
    { id: 'dashboard', name: 'Stats', icon: <IconBarChart size={14} />, prompt: 'Create a dashboard stats section with 4 metric cards showing numbers, trends, and sparklines' },
    { id: 'hero', name: 'Hero', icon: <IconLanding size={14} />, prompt: 'Create a hero section with headline, subheading, CTA buttons, and hero image placeholder' },
];

// ============================================================================
// Utility Components
// ============================================================================

const Spinner: React.FC<{ size?: number }> = ({ size = 14 }) => (
    <div className="spinner" style={{ width: size, height: size }}>
        <div className="spinner-ring"></div>
    </div>
);

// Collapsible Section
const Section: React.FC<{
    title: string;
    icon?: React.ReactNode;
    expanded: boolean;
    onToggle: () => void;
    children: React.ReactNode;
    actions?: React.ReactNode;
}> = ({ title, icon, expanded, onToggle, children, actions }) => (
    <div className={`section ${expanded ? 'expanded' : 'collapsed'}`}>
        <button className="section-header" onClick={onToggle}>
            <div className="section-title">
                {icon}
                <span>{title}</span>
            </div>
            <div className="section-actions">
                {actions}
                <span className="section-chevron">
                    {expanded ? <IconChevronDown size={12} /> : <IconChevronRight size={12} />}
                </span>
            </div>
        </button>
        {expanded && <div className="section-content">{children}</div>}
    </div>
);

// Icon Button
const IconBtn: React.FC<{
    icon: React.ReactNode;
    onClick: () => void;
    title?: string;
    disabled?: boolean;
    variant?: 'default' | 'danger' | 'success' | 'primary';
    size?: 'sm' | 'md';
    active?: boolean;
}> = ({ icon, onClick, title, disabled, variant = 'default', size = 'md', active }) => (
    <button
        className={`icon-btn ${variant} ${size} ${active ? 'active' : ''}`}
        onClick={onClick}
        title={title}
        disabled={disabled}
    >
        {icon}
    </button>
);

// Tooltip
const Tooltip: React.FC<{ content: string; children: React.ReactNode }> = ({ content, children }) => (
    <div className="tooltip-wrapper">
        {children}
        <span className="tooltip">{content}</span>
    </div>
);

// ============================================================================
// API Key Setup
// ============================================================================

const ApiKeySetup: React.FC<{
    onSubmit: (key: string) => void;
}> = ({ onSubmit }) => {
    const [key, setKey] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (key.trim()) {
            onSubmit(key.trim());
        }
    };

    return (
        <div className="api-key-setup">
            <div className="setup-icon">
                <IconKey size={32} />
            </div>
            <h2>API Key Required</h2>
            <p>Enter your Google Gemini API key to start generating UI designs.</p>

            <form onSubmit={handleSubmit}>
                <div className="input-wrapper">
                    <input
                        type="password"
                        value={key}
                        onChange={(e) => setKey(e.target.value)}
                        placeholder="AIza..."
                        className="input-field"
                    />
                </div>
                <button type="submit" className="btn btn-primary btn-full" disabled={!key.trim()}>
                    <IconCheck size={14} />
                    Continue
                </button>
            </form>

            <div className="setup-help">
                <a href="https://makersuite.google.com/app/apikey" target="_blank" rel="noopener">
                    Get API key from Google AI Studio
                </a>
                <p className="hint">Your key is stored locally and never shared.</p>
            </div>
        </div>
    );
};

// ============================================================================
// Quick Actions Bar
// ============================================================================

const QuickActions: React.FC<{
    onSelect: (preset: QuickPreset) => void;
    selected: string | null;
}> = ({ onSelect, selected }) => (
    <div className="quick-actions">
        {QUICK_PRESETS.map((preset) => (
            <button
                key={preset.id}
                className={`quick-btn ${selected === preset.id ? 'active' : ''}`}
                onClick={() => onSelect(preset)}
                title={preset.prompt}
            >
                {preset.icon}
                <span>{preset.name}</span>
            </button>
        ))}
    </div>
);

// ============================================================================
// Model & Settings Panel
// ============================================================================

const ModelSettings: React.FC<{
    model: GeminiModel;
    style: string;
    platform: string;
    colorScheme: string;
    onModelChange: (model: GeminiModel) => void;
    onStyleChange: (style: string) => void;
    onPlatformChange: (platform: string) => void;
    onColorSchemeChange: (colorScheme: string) => void;
}> = ({ model, style, platform, colorScheme, onModelChange, onStyleChange, onPlatformChange, onColorSchemeChange }) => {
    const models = Object.values(GEMINI_MODELS) as GeminiModelConfig[];

    return (
        <div className="model-settings">
            <div className="setting-row">
                <label>Model</label>
                <div className="model-pills">
                    {models.map((m) => (
                        <button
                            key={m.id}
                            className={`pill ${model === m.id ? 'active' : ''}`}
                            onClick={() => onModelChange(m.id as GeminiModel)}
                            title={m.bestFor.join(', ')}
                        >
                            {m.name.replace('Gemini 3 ', '').replace(' Preview', '')}
                        </button>
                    ))}
                </div>
            </div>

            <div className="setting-grid">
                <div className="setting-item">
                    <label><IconPalette size={12} /> Style</label>
                    <select value={style} onChange={(e) => onStyleChange(e.target.value)} className="select-sm">
                        <option value="modern">Modern</option>
                        <option value="minimal">Minimal</option>
                        <option value="playful">Playful</option>
                        <option value="corporate">Corporate</option>
                        <option value="dark">Dark</option>
                    </select>
                </div>

                <div className="setting-item">
                    <label><IconMonitor size={12} /> Platform</label>
                    <select value={platform} onChange={(e) => onPlatformChange(e.target.value)} className="select-sm">
                        <option value="web">Desktop</option>
                        <option value="mobile">Mobile</option>
                        <option value="tablet">Tablet</option>
                        <option value="responsive">Auto</option>
                    </select>
                </div>

                <div className="setting-item">
                    <label><IconSun size={12} /> Theme</label>
                    <select value={colorScheme} onChange={(e) => onColorSchemeChange(e.target.value)} className="select-sm">
                        <option value="light">Light</option>
                        <option value="dark">Dark</option>
                        <option value="auto">Auto</option>
                    </select>
                </div>
            </div>
        </div>
    );
};

// ============================================================================
// Prompt Input with Generation
// ============================================================================

const PromptPanel: React.FC<{
    value: string;
    onChange: (value: string) => void;
    onSubmit: () => void;
    isGenerating: boolean;
    refinementMode: boolean;
    lastSchema: GeneratedUISchema | null;
    onNewDesign: () => void;
    onDeleteDesign: () => void;
    onDuplicateDesign: () => void;
}> = ({ value, onChange, onSubmit, isGenerating, refinementMode, lastSchema, onNewDesign, onDeleteDesign, onDuplicateDesign }) => {
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            onSubmit();
        }
    };

    useEffect(() => {
        const textarea = textareaRef.current;
        if (textarea) {
            textarea.style.height = 'auto';
            textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
        }
    }, [value]);

    return (
        <div className="prompt-panel">
            {refinementMode && lastSchema && (
                <div className="refinement-banner">
                    <div className="refinement-info">
                        <IconEdit size={12} />
                        <span>Editing: {lastSchema.name}</span>
                    </div>
                    <div className="refinement-actions">
                        <IconBtn icon={<IconCopy size={12} />} onClick={onDuplicateDesign} title="Duplicate" size="sm" />
                        <IconBtn icon={<IconTrash size={12} />} onClick={onDeleteDesign} title="Delete" size="sm" variant="danger" />
                        <IconBtn icon={<IconPlus size={12} />} onClick={onNewDesign} title="New design" size="sm" variant="primary" />
                    </div>
                </div>
            )}

            <textarea
                ref={textareaRef}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                    refinementMode
                        ? "Describe changes: bigger button, add shadow, change colors..."
                        : "Describe your UI design..."
                }
                className="textarea-field"
                rows={2}
                disabled={isGenerating}
            />

            <div className="prompt-footer">
                <span className="kbd-hint">
                    <kbd>Ctrl</kbd>+<kbd>Enter</kbd>
                </span>
                <button
                    className="btn btn-primary"
                    onClick={onSubmit}
                    disabled={isGenerating || !value.trim()}
                >
                    {isGenerating ? (
                        <>
                            <Spinner size={12} />
                            <span>Generating...</span>
                        </>
                    ) : (
                        <>
                            {refinementMode ? <IconRefresh size={14} /> : <IconSparkles size={14} />}
                            <span>{refinementMode ? 'Update' : 'Generate'}</span>
                        </>
                    )}
                </button>
            </div>
        </div>
    );
};

// ============================================================================
// AI Analytics Panel
// ============================================================================

const AnalyticsPanel: React.FC<{
    totalGenerations: number;
    successRate: number;
    avgTime: number;
    history: HistoryItem[];
}> = ({ totalGenerations, successRate, avgTime, history }) => {
    const recentModels = history.slice(0, 10).reduce((acc, item) => {
        acc[item.model] = (acc[item.model] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);

    const mostUsedModel = Object.entries(recentModels).sort((a, b) => b[1] - a[1])[0];

    return (
        <div className="analytics-panel">
            <div className="analytics-grid">
                <div className="stat-card">
                    <div className="stat-value">{totalGenerations}</div>
                    <div className="stat-label">Total Generations</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{successRate.toFixed(0)}%</div>
                    <div className="stat-label">Success Rate</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{avgTime > 0 ? `${(avgTime / 1000).toFixed(1)}s` : '-'}</div>
                    <div className="stat-label">Avg Time</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{mostUsedModel ? mostUsedModel[0].split('-')[1] : '-'}</div>
                    <div className="stat-label">Top Model</div>
                </div>
            </div>
        </div>
    );
};

// ============================================================================
// Templates Panel (Compact)
// ============================================================================

const TemplatesPanel: React.FC<{
    selectedCategory: TemplateCategory | 'all';
    onCategoryChange: (category: TemplateCategory | 'all') => void;
    onSelectTemplate: (prompt: string) => void;
}> = ({ selectedCategory, onCategoryChange, onSelectTemplate }) => {
    const categories: { id: TemplateCategory | 'all'; icon: React.ReactNode; label: string }[] = [
        { id: 'all', icon: <IconGrid size={12} />, label: 'All' },
        { id: 'forms', icon: <IconForm size={12} />, label: 'Forms' },
        { id: 'cards', icon: <IconCard size={12} />, label: 'Cards' },
        { id: 'navigation', icon: <IconNavigation size={12} />, label: 'Nav' },
        { id: 'modals', icon: <IconModal size={12} />, label: 'Modals' },
        { id: 'lists', icon: <IconList size={12} />, label: 'Lists' },
        { id: 'dashboards', icon: <IconDashboard size={12} />, label: 'Dash' },
        { id: 'landing', icon: <IconLanding size={12} />, label: 'Landing' },
        { id: 'mobile', icon: <IconMobile size={12} />, label: 'Mobile' },
        { id: 'components', icon: <IconComponent size={12} />, label: 'UI' },
    ];

    const filteredTemplates = selectedCategory === 'all'
        ? PROMPT_TEMPLATES
        : PROMPT_TEMPLATES.filter(t => t.category === selectedCategory);

    return (
        <div className="templates-panel">
            <div className="category-bar">
                {categories.map((cat) => (
                    <button
                        key={cat.id}
                        className={`cat-btn ${selectedCategory === cat.id ? 'active' : ''}`}
                        onClick={() => onCategoryChange(cat.id)}
                    >
                        {cat.icon}
                        <span>{cat.label}</span>
                    </button>
                ))}
            </div>

            <div className="templates-list">
                {filteredTemplates.map((template) => (
                    <div
                        key={template.id}
                        className="template-item"
                        onClick={() => onSelectTemplate(template.prompt)}
                    >
                        <div className="template-name">{template.name}</div>
                        <div className="template-desc">{template.description}</div>
                    </div>
                ))}
            </div>
        </div>
    );
};

// ============================================================================
// History Panel (Compact)
// ============================================================================

const HistoryPanel: React.FC<{
    history: HistoryItem[];
    onSelect: (item: HistoryItem) => void;
    onClear: () => void;
}> = ({ history, onSelect, onClear }) => {
    if (history.length === 0) {
        return (
            <div className="empty-state">
                <IconHistory size={24} />
                <p>No history yet</p>
            </div>
        );
    }

    const formatTime = (ts: number): string => {
        const diff = Date.now() - ts;
        if (diff < 60000) return 'Just now';
        if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
        return new Date(ts).toLocaleDateString();
    };

    return (
        <div className="history-panel">
            <div className="history-header">
                <span>{history.length} items</span>
                <button className="btn-text danger" onClick={onClear}>
                    <IconTrash size={12} /> Clear
                </button>
            </div>

            <div className="history-list">
                {history.map((item) => (
                    <div
                        key={item.id}
                        className={`history-item ${item.error ? 'error' : ''}`}
                        onClick={() => !item.error && onSelect(item)}
                    >
                        <div className="history-meta">
                            <span className="history-model">{item.model.split('-')[1]}</span>
                            <span className="history-time">{formatTime(item.timestamp)}</span>
                        </div>
                        <p className="history-prompt">{item.prompt}</p>
                        {item.error && (
                            <span className="history-error">
                                <IconWarning size={10} /> {item.error}
                            </span>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

// ============================================================================
// Settings Panel
// ============================================================================

// ============================================================================
// Settings Panel
// ============================================================================

const SettingsPanel: React.FC<{
    apiKey: string;
    settings: AppSettings;
    onApiKeyChange: (key: string) => void;
    onClearApiKey: () => void;
    onSettingsChange: (settings: AppSettings) => void;
}> = ({ apiKey, settings, onApiKeyChange, onClearApiKey, onSettingsChange }) => {
    const [activeTab, setActiveTab] = useState<'general' | 'ai' | 'editor' | 'about'>('general');
    const [newKey, setNewKey] = useState('');
    const [showKey, setShowKey] = useState(false);
    const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
    const [testMessage, setTestMessage] = useState('');

    const maskedKey = apiKey ? `${apiKey.slice(0, 8)}...${apiKey.slice(-4)}` : '';

    const handleTestConnection = async () => {
        if (!apiKey) return;
        setTestStatus('testing');
        setTestMessage('Testing connection...');

        try {
            const service = getGeminiService(apiKey);
            const result = await service.testConnection(settings.defaultModel);

            if (result.success) {
                setTestStatus('success');
                setTestMessage('Connected successfully!');
            } else {
                setTestStatus('error');
                setTestMessage(result.message);
            }
        } catch (e) {
            setTestStatus('error');
            setTestMessage(e instanceof Error ? e.message : 'Connection failed');
        }
    };

    const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
        onSettingsChange({ ...settings, [key]: value });
        // Reset test status when settings change
        if (key === 'defaultModel') {
            setTestStatus('idle');
            setTestMessage('');
        }
    };

    const renderTabContent = () => {
        switch (activeTab) {
            case 'general':
                return (
                    <div className="settings-content">
                        <div className="setting-group">
                            <label className="setting-label">Language</label>
                            <select
                                className="select-sm"
                                value={settings.language}
                                onChange={(e) => updateSetting('language', e.target.value as any)}
                            >
                                <option value="en">English (US)</option>
                                <option value="es">Español</option>
                                <option value="fr">Français</option>
                                <option value="de">Deutsch</option>
                                <option value="ja">日本語</option>
                            </select>
                        </div>
                        <div className="setting-group">
                            <label className="setting-label flex-row">
                                <span className="flex-1">Notifications</span>
                                <input
                                    type="checkbox"
                                    checked={settings.notifications}
                                    onChange={(e) => updateSetting('notifications', e.target.checked)}
                                />
                            </label>
                            <p className="setting-help">Show success/error toasts inside the plugin.</p>
                        </div>
                        <div className="setting-group">
                            <label className="setting-label">Reset Defaults</label>
                            <button className="btn btn-sm btn-text danger" onClick={() => {
                                onSettingsChange({
                                    language: 'en',
                                    notifications: true,
                                    defaultModel: 'gemini-2.0-flash',
                                    temperature: 0.7,
                                    layerPrefix: 'AI',
                                    autoLayoutStrictness: 'loose'
                                });
                            }}>
                                <IconRefresh size={12} /> Reset to Default Settings
                            </button>
                        </div>
                    </div>
                );
            case 'ai':
                return (
                    <div className="settings-content">
                        <div className="setting-group">
                            <label className="setting-label">API Key</label>
                            <div className="key-display">
                                <code>{showKey ? apiKey : maskedKey}</code>
                                <IconBtn
                                    icon={showKey ? <IconEyeOff size={12} /> : <IconEye size={12} />}
                                    onClick={() => setShowKey(!showKey)}
                                    title={showKey ? 'Hide' : 'Show'}
                                    size="sm"
                                />
                            </div>
                            <div className="key-update">
                                <input
                                    type="password"
                                    value={newKey}
                                    onChange={(e) => setNewKey(e.target.value)}
                                    placeholder="Enter new key"
                                    className="input-sm"
                                />
                                <button
                                    className="btn btn-sm"
                                    onClick={() => { onApiKeyChange(newKey); setNewKey(''); }}
                                    disabled={!newKey.trim()}
                                >
                                    Update
                                </button>
                            </div>

                            {
                                apiKey && (
                                    <div className={`connection-status ${testStatus}`}>
                                        <div className="status-header">
                                            <button
                                                className="btn btn-sm btn-outline text-left"
                                                onClick={handleTestConnection}
                                                disabled={testStatus === 'testing'}
                                                style={{ flex: 1 }}
                                            >
                                                {testStatus === 'testing' ? <Spinner size={12} /> : <IconRefresh size={12} />}
                                                Test Connection
                                            </button>
                                            {testStatus === 'success' && <IconCheck size={16} color="var(--success)" />}
                                            {testStatus === 'error' && <IconWarning size={16} color="var(--danger)" />}
                                        </div>
                                        {testMessage && (
                                            <p className={`status-message ${testStatus}`}>
                                                {testMessage}
                                            </p>
                                        )}
                                    </div>
                                )
                            }

                            <button className="btn btn-sm btn-text danger" onClick={onClearApiKey}>
                                <IconTrash size={12} /> Remove Key
                            </button>
                        </div >

                        <div className="setting-group">
                            <label className="setting-label">Model Selection</label>
                            <div className="model-selector">
                                <select
                                    className="select-sm"
                                    value={['gemini-2.0-flash', 'gemini-1.5-pro', 'gemini-1.5-flash'].includes(settings.defaultModel) ? settings.defaultModel : 'custom'}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (val !== 'custom') {
                                            updateSetting('defaultModel', val as GeminiModel);
                                        } else {
                                            // Switch to custom mode, keep current value if it's already custom, or default to empty
                                            if (['gemini-2.0-flash', 'gemini-1.5-pro', 'gemini-1.5-flash'].includes(settings.defaultModel)) {
                                                updateSetting('defaultModel', '');
                                            }
                                        }
                                    }}
                                >
                                    <option value="gemini-2.0-flash">Gemini 2.0 Flash (Recommended)</option>
                                    <option value="gemini-1.5-pro">Gemini 1.5 Pro</option>
                                    <option value="gemini-1.5-flash">Gemini 1.5 Flash</option>
                                    <option value="custom">Custom / Experimental...</option>
                                </select>

                                {(!['gemini-2.0-flash', 'gemini-1.5-pro', 'gemini-1.5-flash'].includes(settings.defaultModel)) && (
                                    <div className="custom-model-input">
                                        <input
                                            type="text"
                                            className="input-sm"
                                            placeholder="Enter Model ID (e.g. gemini-1.5-pro-002)"
                                            value={settings.defaultModel}
                                            onChange={(e) => updateSetting('defaultModel', e.target.value)}
                                        />
                                        <p className="setting-help warning">
                                            <IconWarning size={10} /> You are using a custom model ID. Ensure you have access.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="setting-group">
                            <label className="setting-label">Temperature: {settings.temperature}</label>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.1"
                                value={settings.temperature}
                                onChange={(e) => updateSetting('temperature', parseFloat(e.target.value))}
                                className="w-full"
                            />
                            <p className="setting-help">Lower context is more deterministic, higher is more creative.</p>
                        </div>
                    </div >
                );
            case 'editor':
                return (
                    <div className="settings-content">
                        <div className="setting-group">
                            <label className="setting-label">Auto-Layout Strictness</label>
                            <select
                                className="select-sm"
                                value={settings.autoLayoutStrictness}
                                onChange={(e) => updateSetting('autoLayoutStrictness', e.target.value as any)}
                            >
                                <option value="loose">Loose (Adaptive)</option>
                                <option value="strict">Strict (Grid Enforced)</option>
                            </select>
                        </div>
                        <div className="setting-group">
                            <label className="setting-label">Generated Layer Prefix</label>
                            <input
                                type="text"
                                className="input-sm"
                                value={settings.layerPrefix}
                                onChange={(e) => updateSetting('layerPrefix', e.target.value)}
                            />
                        </div>
                    </div>
                );
            case 'about':
                return (
                    <div className="settings-content centered">
                        <div className="about-logo">
                            <IconSparkles size={32} color="var(--primary)" />
                        </div>
                        <h4>Gemini UI Studio</h4>
                        <p className="version">Version 3.1.0</p>
                        <p className="about-desc">AI-powered design companion for Figma, powered by Google Gemini 2.0.</p>
                        <div className="about-links">
                            <a href="#" className="link">Documentation</a>
                            <a href="#" className="link">Report Issue</a>
                        </div>
                    </div>
                );
        }
    };

    return (
        <div className="settings-panel-upgraded">
            <div className="settings-sidebar">
                <button
                    className={`settings-tab ${activeTab === 'general' ? 'active' : ''}`}
                    onClick={() => setActiveTab('general')}
                >
                    <IconSettings size={14} /> <span>General</span>
                </button>
                <button
                    className={`settings-tab ${activeTab === 'ai' ? 'active' : ''}`}
                    onClick={() => setActiveTab('ai')}
                >
                    <IconSparkles size={14} /> <span>AI Config</span>
                </button>
                <button
                    className={`settings-tab ${activeTab === 'editor' ? 'active' : ''}`}
                    onClick={() => setActiveTab('editor')}
                >
                    <IconEdit size={14} /> <span>Editor</span>
                </button>
                <button
                    className={`settings-tab ${activeTab === 'about' ? 'active' : ''}`}
                    onClick={() => setActiveTab('about')}
                >
                    <IconInfo size={14} /> <span>About</span>
                </button>
            </div>
            <div className="settings-main">
                {renderTabContent()}
            </div>
        </div>
    );
};

// ============================================================================
// Main App
// ============================================================================

const App: React.FC = () => {
    const [state, setState] = useState<AppState>({
        apiKey: '',
        apiKeySet: false,
        prompt: '',
        model: 'gemini-3-flash-preview',
        style: 'modern',
        platform: 'web',
        colorScheme: 'light',
        isGenerating: false,
        error: null,
        history: [],
        activeTab: 'generate',
        selectedCategory: 'all',
        lastSchema: null,
        refinementMode: false,
        lastNodeId: null,
        expandedSections: { model: true, quick: true, prompt: true },
        showAdvanced: false,
        isMinimized: false,
        windowSize: { width: 420, height: 640 },
        theme: 'auto',
        totalGenerations: 0,
        successRate: 100,
        avgGenerationTime: 0,
        selectedPreset: null,
        isBuilding: false,
        buildLog: [],
        nodeCount: 0,
        isDragging: false,
        importedImage: null,
        selectionContext: null,
        settings: {
            language: 'en',
            notifications: true,
            defaultModel: 'gemini-2.0-flash',
            temperature: 0.7,
            layerPrefix: 'AI',
            autoLayoutStrictness: 'loose'
        }
    });

    const geminiServiceRef = useRef<GeminiService | null>(null);
    const generationStartTime = useRef<number>(0);

    // Load saved data on mount
    useEffect(() => {
        parent.postMessage({ pluginMessage: { type: 'load-api-key' } }, '*');

        // localStorage may not be available in Figma's data: URL context
        try {
            const saved = localStorage.getItem('gemini-ui-studio');
            if (saved) {
                const data = JSON.parse(saved);
                setState(s => ({
                    ...s,
                    history: data.history || [],
                    totalGenerations: data.totalGenerations || 0,
                    successRate: data.successRate || 100,
                    avgGenerationTime: data.avgGenerationTime || 0,
                }));
            }
        } catch (e) {
            // Ignore - localStorage not available in Figma plugin
        }
    }, []);

    // Listen for plugin messages
    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            const msg = event.data.pluginMessage as PluginMessage;
            if (!msg) return;

            switch (msg.type) {
                case 'api-key-loaded':
                    if (msg.data) {
                        setState(s => ({ ...s, apiKey: msg.data as string, apiKeySet: true }));
                        geminiServiceRef.current = getGeminiService(msg.data as string);
                    }
                    break;
                case 'node-created':
                case 'node-updated':
                    const nodeData = msg.data as { nodeId: string; name: string };
                    setState(s => ({
                        ...s,
                        lastNodeId: nodeData.nodeId,
                        isBuilding: false
                    }));
                    break;
                case 'build-progress':
                    const progress = msg.data as { type: string; name: string };
                    setState(s => ({
                        ...s,
                        isBuilding: true,
                        nodeCount: s.nodeCount + 1,
                        buildLog: [
                            ...s.buildLog,
                            { type: progress.type, name: progress.name, time: Date.now() }
                        ].slice(-10) // Keep last 10 items
                    }));
                    break;
                case 'node-deleted':
                    setState(s => ({
                        ...s,
                        lastNodeId: null,
                        lastSchema: null,
                        refinementMode: false,
                    }));
                    break;
                case 'layout-analysis-complete':
                    // @ts-ignore
                    const analysisData = msg.data as { analysis: any, serialized: string };
                    const prompt = `Reconstruct this layout into a clean Auto-Layout hierarchy.
Physics Analysis:
- Messiness: ${Math.round(analysisData.analysis.messinessScore * 100)}%
- Structure: ${analysisData.analysis.suggestedStructure}
- Findings: ${analysisData.analysis.explanation}

Context (JSON):
${analysisData.serialized}

Ensure proper nesting of Frames. If structure is GRID, use Wrap behavior.`;

                    setState(s => ({
                        ...s,
                        prompt: prompt,
                        activeTab: 'generate'
                    }));
                    break;
                case 'selection-context-update':
                    setState(s => ({ ...s, selectionContext: msg.data as any }));
                    break;
            }
        };

        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, []);

    // Save data when it changes (localStorage may not be available)
    useEffect(() => {
        try {
            localStorage.setItem('gemini-ui-studio', JSON.stringify({
                history: state.history.slice(0, 50),
                totalGenerations: state.totalGenerations,
                successRate: state.successRate,
                avgGenerationTime: state.avgGenerationTime,
            }));
        } catch (e) {
            // Ignore - localStorage not available in Figma plugin
        }
    }, [state.history, state.totalGenerations, state.successRate, state.avgGenerationTime]);

    // API key handlers
    const handleApiKeySubmit = useCallback((key: string) => {
        parent.postMessage({ pluginMessage: { type: 'save-api-key', data: key } }, '*');
        geminiServiceRef.current = getGeminiService(key);
        setState(s => ({ ...s, apiKey: key, apiKeySet: true }));
    }, []);

    const handleClearApiKey = useCallback(() => {
        parent.postMessage({ pluginMessage: { type: 'save-api-key', data: '' } }, '*');
        geminiServiceRef.current = null;
        setState(s => ({ ...s, apiKey: '', apiKeySet: false }));
    }, []);

    // Generation handler
    const handleGenerate = useCallback(async () => {
        if (!state.prompt.trim() || state.isGenerating) return;
        if (!geminiServiceRef.current) {
            setState(s => ({ ...s, error: 'Service not initialized' }));
            return;
        }

        setState(s => ({
            ...s,
            isGenerating: true,
            error: null,
            buildLog: [],
            nodeCount: 0,
            isBuilding: false
        }));
        generationStartTime.current = Date.now();

        const historyItem: HistoryItem = {
            id: Date.now().toString(),
            timestamp: Date.now(),
            prompt: state.prompt,
            model: state.model,
        };

        try {
            let schema: GeneratedUISchema;

            if (state.refinementMode && state.lastSchema) {
                schema = await geminiServiceRef.current.refineUI(
                    state.lastSchema,
                    state.prompt,
                    state.model
                );
            } else {
                schema = await geminiServiceRef.current.generateUI({
                    prompt: state.prompt,
                    model: state.model,
                    style: state.style,
                    platform: state.platform,
                    colorScheme: state.colorScheme,
                });
            }

            historyItem.schema = schema;

            // Calculate stats
            const genTime = Date.now() - generationStartTime.current;
            const newTotal = state.totalGenerations + 1;
            const newAvg = ((state.avgGenerationTime * state.totalGenerations) + genTime) / newTotal;

            // Send to Figma
            if (state.refinementMode && state.lastNodeId) {
                parent.postMessage({
                    pluginMessage: { type: 'update-ui', data: { schema, nodeId: state.lastNodeId } }
                }, '*');
            } else {
                parent.postMessage({
                    pluginMessage: { type: 'create-ui', data: schema }
                }, '*');
            }

            setState(s => ({
                ...s,
                isGenerating: false,
                prompt: '',
                lastSchema: schema,
                refinementMode: true,
                history: [historyItem, ...s.history],
                totalGenerations: newTotal,
                avgGenerationTime: newAvg,
                selectedPreset: null,
            }));

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Generation failed';
            historyItem.error = errorMessage;

            const failedTotal = state.totalGenerations + 1;
            const successCount = Math.round((state.successRate / 100) * state.totalGenerations);
            const newSuccessRate = (successCount / failedTotal) * 100;

            setState(s => ({
                ...s,
                isGenerating: false,
                error: errorMessage,
                history: [historyItem, ...s.history],
                totalGenerations: failedTotal,
                successRate: newSuccessRate,
            }));
        }
    }, [state]);

    // Quick preset handler
    const handleQuickPreset = useCallback((preset: QuickPreset) => {
        setState(s => ({
            ...s,
            prompt: preset.prompt,
            selectedPreset: preset.id,
            refinementMode: false,
            lastSchema: null,
        }));
    }, []);

    // Template handler
    const handleSelectTemplate = useCallback((prompt: string) => {
        setState(s => ({
            ...s,
            prompt,
            activeTab: 'generate',
            refinementMode: false,
            lastSchema: null,
        }));
    }, []);

    // History handler
    const handleSelectHistory = useCallback((item: HistoryItem) => {
        if (item.schema) {
            parent.postMessage({
                pluginMessage: { type: 'create-ui', data: item.schema }
            }, '*');

            setState(s => ({
                ...s,
                lastSchema: item.schema!,
                refinementMode: true,
                activeTab: 'generate',
                prompt: '',
            }));
        }
    }, []);

    // Action handlers
    const handleNewDesign = useCallback(() => {
        setState(s => ({
            ...s,
            refinementMode: false,
            lastSchema: null,
            lastNodeId: null,
            prompt: '',
        }));
    }, []);

    const handleDeleteDesign = useCallback(() => {
        if (state.lastNodeId) {
            parent.postMessage({ pluginMessage: { type: 'delete-node', data: state.lastNodeId } }, '*');
        }
    }, [state.lastNodeId]);

    const handleDuplicateDesign = useCallback(() => {
        if (state.lastNodeId) {
            parent.postMessage({ pluginMessage: { type: 'duplicate-node', data: state.lastNodeId } }, '*');
        }
    }, [state.lastNodeId]);

    const handleClearHistory = useCallback(() => {
        setState(s => ({ ...s, history: [] }));
    }, []);

    const toggleSection = useCallback((section: string) => {
        setState(s => ({
            ...s,
            expandedSections: { ...s.expandedSections, [section]: !s.expandedSections[section] }
        }));
    }, []);

    // Handle Image Paste
    useEffect(() => {
        const onPaste = async (e: ClipboardEvent) => {
            // Only handle paste if we are in the app
            try {
                // @ts-ignore - React ClipboardEvent vs Native ClipboardEvent mismatch
                handlePaste(e, async (file) => {
                    const base64 = await processImage(file);
                    setState(s => ({
                        ...s,
                        importedImage: base64,
                        activeTab: 'tools', // Switch to tools tab to show preview
                        prompt: s.prompt || "Recreate this UI as editable Figma layers"
                    }));
                });
            } catch (err) {
                console.error("Paste error", err);
            }
        };

        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    }, []);

    // Handle Image Drop
    const handleDrop = useCallback(async (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setState(s => ({ ...s, isDragging: false }));

        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            try {
                const base64 = await processImage(file);
                setState(s => ({
                    ...s,
                    importedImage: base64,
                    prompt: s.prompt || "Recreate this UI as editable Figma layers"
                }));
            } catch (err) {
                setState(s => ({ ...s, error: 'Failed to process image' }));
            }
        }
    }, []);

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!state.isDragging) {
            setState(s => ({ ...s, isDragging: true }));
        }
    }, [state.isDragging]);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setState(s => ({ ...s, isDragging: false }));
    }, []);

    // Handle Generation from Image
    const handleGenerateFromImage = useCallback(async () => {
        if (!state.importedImage || !geminiServiceRef.current) return;

        setState(s => ({ ...s, isGenerating: true, error: null }));
        generationStartTime.current = Date.now();

        try {
            const schema = await geminiServiceRef.current.generateFromImage(
                state.importedImage,
                state.prompt,
                'gemini-2.0-flash'
            );

            setState(s => ({ ...s, lastSchema: schema }));
            parent.postMessage({ pluginMessage: { type: 'create-ui', data: schema } }, '*');

            // Stats update
            const duration = Date.now() - generationStartTime.current;
            setState(s => ({
                ...s,
                isGenerating: false,
                importedImage: null, // Clear image after generation
                totalGenerations: s.totalGenerations + 1,
                avgGenerationTime: Math.round(((s.avgGenerationTime * s.totalGenerations) + duration) / (s.totalGenerations + 1))
            }));
        } catch (err) {
            setState(s => ({
                ...s,
                isGenerating: false,
                error: err instanceof Error ? err.message : 'Generation failed'
            }));
        }
    }, [state.importedImage, state.prompt]);

    // Handle minimize
    const handleMinimize = useCallback(() => {
        setState(s => ({ ...s, isMinimized: true }));
        parent.postMessage({ pluginMessage: { type: 'minimize-ui' } }, '*');
    }, []);

    // Handle restore from minimized
    const handleRestore = useCallback(() => {
        setState(s => ({ ...s, isMinimized: false }));
        parent.postMessage({
            pluginMessage: {
                type: 'restore-ui',
                data: state.windowSize
            }
        }, '*');
    }, [state.windowSize]);

    // Handle resize
    const handleResize = useCallback((delta: { width: number; height: number }) => {
        setState(s => {
            const newWidth = Math.max(280, Math.min(600, s.windowSize.width + delta.width));
            const newHeight = Math.max(300, Math.min(900, s.windowSize.height + delta.height));
            parent.postMessage({
                pluginMessage: {
                    type: 'resize-ui',
                    data: { width: newWidth, height: newHeight }
                }
            }, '*');
            return { ...s, windowSize: { width: newWidth, height: newHeight } };
        });
    }, []);

    // Handle theme change
    const handleThemeChange = useCallback((theme: 'light' | 'dark' | 'auto') => {
        setState(s => ({ ...s, theme }));
        // Apply theme immediately
        if (theme === 'auto') {
            document.documentElement.removeAttribute('data-theme');
        } else {
            document.documentElement.setAttribute('data-theme', theme);
        }
        // Save to localStorage (may fail in Figma's data: URL context)
        try {
            localStorage.setItem('gemini-theme', theme);
        } catch (e) {
            // localStorage not available in Figma plugin iframe
        }
    }, []);

    // Apply saved theme on mount
    useEffect(() => {
        try {
            const savedTheme = localStorage.getItem('gemini-theme') as 'light' | 'dark' | 'auto' | null;
            if (savedTheme) {
                handleThemeChange(savedTheme);
                setState(s => ({ ...s, theme: savedTheme }));
            }
        } catch (e) {
            // localStorage not available in Figma plugin iframe
        }
    }, []);

    // Render API key setup if not set
    if (!state.apiKeySet) {
        return <ApiKeySetup onSubmit={handleApiKeySubmit} />;
    }

    // Render minimized icon if minimized
    if (state.isMinimized) {
        return (
            <div className="app minimized">
                <MinimizedIcon onClick={handleRestore} />
            </div>
        );
    }

    return (
        <div className="app" data-theme={state.theme !== 'auto' ? state.theme : undefined}>
            {/* Resize Handles */}
            <ResizeHandle position="right" onResize={handleResize} />
            <ResizeHandle position="bottom" onResize={handleResize} />
            <ResizeHandle position="corner" onResize={handleResize} />

            {/* Header with tabs */}
            <header className="header">
                <div className="header-brand">
                    <IconSparkles size={16} />
                    <span>Gemini UI</span>
                </div>
                <nav className="header-nav">
                    {(['generate', 'tools', 'templates', 'history', 'settings'] as const).map((tab) => (
                        <button
                            key={tab}
                            className={`nav-btn ${state.activeTab === tab ? 'active' : ''}`}
                            onClick={() => setState(s => ({ ...s, activeTab: tab }))}
                            title={tab.charAt(0).toUpperCase() + tab.slice(1)}
                        >
                            {tab === 'generate' && <IconSparkles size={14} />}
                            {tab === 'tools' && <IconTools size={14} />}
                            {tab === 'templates' && <IconGrid size={14} />}
                            {tab === 'history' && <IconHistory size={14} />}
                            {tab === 'settings' && <IconSettings size={14} />}
                        </button>
                    ))}
                </nav>
                <div className="window-controls">
                    <button
                        className="window-btn"
                        onClick={() => handleThemeChange(state.theme === 'dark' ? 'light' : 'dark')}
                        title={state.theme === 'dark' ? 'Light mode' : 'Dark mode'}
                    >
                        {state.theme === 'dark' ? <IconSun size={14} /> : <IconMoon size={14} />}
                    </button>
                    <button
                        className="window-btn minimize"
                        onClick={handleMinimize}
                        title="Minimize"
                    >
                        <IconMinimize size={14} />
                    </button>
                </div>
            </header>

            {/* Error Banner */}
            {state.error && (
                <div className="error-banner">
                    <IconWarning size={14} />
                    <span>{state.error}</span>
                    <IconBtn
                        icon={<IconX size={12} />}
                        onClick={() => setState(s => ({ ...s, error: null }))}
                        size="sm"
                    />
                </div>
            )}

            {/* Main Content */}
            <main className="main">
                {state.activeTab === 'generate' && (
                    <div className="generate-view">
                        {/* Quick Actions */}
                        <Section
                            title="Quick Start"
                            icon={<IconZap size={14} />}
                            expanded={state.expandedSections.quick ?? true}
                            onToggle={() => toggleSection('quick')}
                        >
                            <QuickActions onSelect={handleQuickPreset} selected={state.selectedPreset} />
                        </Section>

                        {/* Model & Settings */}
                        <Section
                            title="Settings"
                            icon={<IconSliders size={14} />}
                            expanded={state.expandedSections.model ?? true}
                            onToggle={() => toggleSection('model')}
                        >
                            <ModelSettings
                                model={state.model}
                                style={state.style}
                                platform={state.platform}
                                colorScheme={state.colorScheme}
                                onModelChange={(model) => setState(s => ({ ...s, model }))}
                                onStyleChange={(style) => setState(s => ({ ...s, style: style as any }))}
                                onPlatformChange={(platform) => setState(s => ({ ...s, platform: platform as any }))}
                                onColorSchemeChange={(colorScheme) => setState(s => ({ ...s, colorScheme: colorScheme as any }))}
                            />
                        </Section>

                        {/* Prompt Input */}
                        <Section
                            title={state.refinementMode ? "Refine Design" : "Generate Design"}
                            icon={state.refinementMode ? <IconEdit size={14} /> : <IconSparkles size={14} />}
                            expanded={true}
                            onToggle={() => { }}
                        >
                            <PromptPanel
                                value={state.prompt}
                                onChange={(prompt) => setState(s => ({ ...s, prompt }))}
                                onSubmit={handleGenerate}
                                isGenerating={state.isGenerating}
                                refinementMode={state.refinementMode}
                                lastSchema={state.lastSchema}
                                onNewDesign={handleNewDesign}
                                onDeleteDesign={handleDeleteDesign}
                                onDuplicateDesign={handleDuplicateDesign}
                            />
                        </Section>

                        {/* Analytics */}
                        <Section
                            title="Analytics"
                            icon={<IconBarChart size={14} />}
                            expanded={state.expandedSections.analytics ?? false}
                            onToggle={() => toggleSection('analytics')}
                        >
                            <AnalyticsPanel
                                totalGenerations={state.totalGenerations}
                                successRate={state.successRate}
                                avgTime={state.avgGenerationTime}
                                history={state.history}
                            />
                        </Section>
                    </div>
                )}

                {state.activeTab === 'tools' && (
                    <div className="tools-panel">
                        {/* Smart Auto-Layout Fixer */}
                        <div className="tool-card" onClick={() => {
                            parent.postMessage({ pluginMessage: { type: 'fix-selection-layout' } }, '*');
                        }}>
                            <div className="tool-card-header">
                                <div className="tool-card-icon"><IconFix size={18} /></div>
                                <div className="tool-card-title">Auto-Layout Fixer</div>
                            </div>
                            <div className="tool-card-desc">
                                Analyze and fix messy layouts. Automatically apply proper auto-layout, spacing, and alignment.
                            </div>
                        </div>

                        {/* Design Variants */}
                        <div className="tool-card" onClick={() => {
                            setState(s => ({ ...s, prompt: `Generate 3 visual variants of the current design: ${state.lastSchema?.name || 'the selected element'}`, activeTab: 'generate' }));
                        }}>
                            <div className="tool-card-header">
                                <div className="tool-card-icon"><IconVariants size={18} /></div>
                                <div className="tool-card-title">Design Variants</div>
                            </div>
                            <div className="tool-card-desc">
                                Generate multiple visual variations of your design for A/B testing.
                            </div>
                        </div>

                        {/* Contextual Suggestions */}
                        <div className="tool-card" onClick={() => {
                            parent.postMessage({ pluginMessage: { type: 'analyze-selection' } }, '*');
                        }}>
                            <div className="tool-card-header">
                                <div className="tool-card-icon"><IconLightbulb size={18} /></div>
                                <div className="tool-card-title">Smart Suggestions</div>
                            </div>
                            <div className="tool-card-desc">
                                Get AI-powered suggestions for components to add based on your selection.
                            </div>
                        </div>

                        {/* Screenshot to Figma */}
                        <div
                            className={`tool-card ${state.isDragging ? 'drag-active' : ''}`}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            onClick={() => !state.importedImage && document.getElementById('file-upload')?.click()}
                        >
                            <input
                                type="file"
                                id="file-upload"
                                style={{ display: 'none' }}
                                accept="image/*"
                                onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                        const base64 = await processImage(file);
                                        setState(s => ({ ...s, importedImage: base64, prompt: s.prompt || "Recreate this UI as editable Figma layers" }));
                                    }
                                }}
                            />

                            {state.importedImage ? (
                                <div className="image-preview-container">
                                    <div className="image-preview" style={{ backgroundImage: `url(data:image/jpeg;base64,${state.importedImage})` }} />
                                    <div className="image-actions">
                                        <button
                                            className="btn btn-primary"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleGenerateFromImage();
                                            }}
                                            disabled={state.isGenerating}
                                        >
                                            {state.isGenerating ? 'Analyzing...' : 'Generate Design'}
                                        </button>
                                        <button
                                            className="btn btn-icon"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setState(s => ({ ...s, importedImage: null }));
                                            }}
                                        >
                                            <IconTrash size={14} />
                                        </button>
                                    </div>
                                    <div className="image-prompt-input">
                                        <input
                                            type="text"
                                            value={state.prompt}
                                            onChange={(e) => setState(s => ({ ...s, prompt: e.target.value }))}
                                            placeholder="Add instructions (e.g. 'Make it dark mode')"
                                            onClick={(e) => e.stopPropagation()}
                                        />
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="tool-card-header">
                                        <div className="tool-card-icon"><IconScan size={18} /></div>
                                        <div className="tool-card-title">Screenshot to Figma</div>
                                    </div>
                                    <div className="tool-card-desc">
                                        {state.isDragging ? 'Drop image here' : 'Drag & drop a screenshot, paste from clipboard, or click to upload.'}
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Diagram / Symbol Templates */}
                        <Section
                            title="Diagrams & Symbols"
                            icon={<IconCircuit size={14} />}
                            expanded={state.expandedSections.diagrams ?? true}
                            onToggle={() => toggleSection('diagrams')}
                        >
                            <div className="diagram-grid">
                                {[
                                    { icon: <IconCircuit size={20} />, name: 'AND Gate', prompt: 'Draw an AND logic gate symbol with 2 inputs and 1 output' },
                                    { icon: <IconCircuit size={20} />, name: 'OR Gate', prompt: 'Draw an OR logic gate symbol with 2 inputs and 1 output' },
                                    { icon: <IconCircuit size={20} />, name: 'XOR Gate', prompt: 'Draw an XOR logic gate symbol with 2 inputs and 1 output' },
                                    { icon: <IconCircuit size={20} />, name: 'NOT Gate', prompt: 'Draw a NOT gate (inverter) logic symbol' },
                                    { icon: <IconFlowchart size={20} />, name: 'Flowchart', prompt: 'Create a simple flowchart with start, 2 process steps, a decision, and end' },
                                    { icon: <IconMath size={20} />, name: 'Fraction', prompt: 'Draw a mathematical fraction with a numerator and denominator' },
                                ].map((item, i) => (
                                    <div
                                        key={i}
                                        className="diagram-item"
                                        onClick={() => setState(s => ({ ...s, prompt: item.prompt, activeTab: 'generate' }))}
                                    >
                                        <div className="diagram-item-icon">{item.icon}</div>
                                        <div className="diagram-item-name">{item.name}</div>
                                    </div>
                                ))}
                            </div>
                        </Section>
                    </div>
                )}

                {state.activeTab === 'templates' && (
                    <TemplatesPanel
                        selectedCategory={state.selectedCategory}
                        onCategoryChange={(category) => setState(s => ({ ...s, selectedCategory: category }))}
                        onSelectTemplate={handleSelectTemplate}
                    />
                )}

                {state.activeTab === 'history' && (
                    <HistoryPanel
                        history={state.history}
                        onSelect={handleSelectHistory}
                        onClear={handleClearHistory}
                    />
                )}

                {state.activeTab === 'settings' && (
                    <SettingsPanel
                        apiKey={state.apiKey}
                        settings={state.settings}
                        onApiKeyChange={handleApiKeySubmit}
                        onClearApiKey={handleClearApiKey}
                        onSettingsChange={(newSettings) => setState(s => ({ ...s, settings: newSettings }))}
                    />
                )}
            </main>

            <SuggestionPill
                context={state.selectionContext}
                onAction={(prompt) => setState(s => ({ ...s, prompt, activeTab: 'generate' }))}
            />
        </div>
    );
};

// ============================================================================
// Mount App
// ============================================================================

const root = createRoot(document.getElementById('root')!);
root.render(
    <ErrorBoundary>
        <App />
    </ErrorBoundary>
);
