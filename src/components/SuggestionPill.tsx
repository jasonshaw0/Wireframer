import React, { useMemo } from 'react';
import { IconSparkles, IconLayers, IconType, IconLayout } from './icons';

interface SelectionContext {
    count: number;
    type: string;
    hasAutoLayout?: boolean;
    text?: string;
    name?: string;
}

interface SuggestionPillProps {
    context: SelectionContext | null;
    onAction: (prompt: string) => void;
}

export const SuggestionPill: React.FC<SuggestionPillProps> = ({ context, onAction }) => {

    const suggestion = useMemo(() => {
        if (!context || context.count === 0) return null;

        if (context.count > 1) {
            return {
                label: `Fix Layout (${context.count} items)`,
                icon: <IconLayout size={14} />,
                prompt: "Reorganize the selected elements into a clean Auto-Layout structure."
            };
        }

        if (context.type === 'TEXT') {
            return {
                label: 'Generate Styles',
                icon: <IconType size={14} />,
                prompt: `Generate 3 distinct typography styles for the text "${context.text}".`
            };
        }

        if (context.type === 'FRAME' || context.type === 'INSTANCE') {
            return {
                label: 'Create Variants',
                icon: <IconLayers size={14} />,
                prompt: "Create Hover, Active, and Disabled states for this button."
            };

            if (!context.hasAutoLayout) {
                return {
                    label: 'Auto-Layout',
                    icon: <IconLayout size={14} />,
                    prompt: "Convert this frame to Auto-Layout and fix spacing/alignment."
                };
            }

            return {
                label: 'Suggest Improvements',
                icon: <IconSparkles size={14} />,
                prompt: "Analyze this component and suggest visual improvements."
            };
        }

        return null;
    }, [context]);

    if (!suggestion) return null;

    return (
        <div className="suggestion-pill-container" style={{
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            zIndex: 100
        }}>
            <button
                className="suggestion-pill"
                onClick={() => onAction(suggestion.prompt)}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 12px',
                    background: 'var(--brand-primary)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '20px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 500,
                    animation: 'slideUp 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
                }}
            >
                {suggestion.icon}
                <span>{suggestion.label}</span>
            </button>
            <style>{`
                @keyframes slideUp {
                    from { transform: translateY(20px); opacity: 0; }
                    to { transform: translateY(0); opacity: 1; }
                }
                .suggestion-pill:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 6px 16px rgba(0,0,0,0.2) !important;
                }
            `}</style>
        </div>
    );
};
