/**
 * ResizeHandle Component
 * Allows users to resize the plugin window by dragging edges/corners
 */

import React, { useCallback, useRef, useEffect } from 'react';

export type ResizePosition = 'right' | 'bottom' | 'corner';

interface ResizeHandleProps {
    position: ResizePosition;
    onResize: (delta: { width: number; height: number }) => void;
    onResizeStart?: () => void;
    onResizeEnd?: () => void;
}

export const ResizeHandle: React.FC<ResizeHandleProps> = ({
    position,
    onResize,
    onResizeStart,
    onResizeEnd,
}) => {
    const isDragging = useRef(false);
    const startPos = useRef({ x: 0, y: 0 });

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        isDragging.current = true;
        startPos.current = { x: e.clientX, y: e.clientY };
        onResizeStart?.();

        document.body.style.cursor = position === 'corner'
            ? 'nwse-resize'
            : position === 'right'
                ? 'ew-resize'
                : 'ns-resize';
        document.body.style.userSelect = 'none';
    }, [position, onResizeStart]);

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!isDragging.current) return;

            const deltaX = e.clientX - startPos.current.x;
            const deltaY = e.clientY - startPos.current.y;

            let widthDelta = 0;
            let heightDelta = 0;

            if (position === 'right' || position === 'corner') {
                widthDelta = deltaX;
            }
            if (position === 'bottom' || position === 'corner') {
                heightDelta = deltaY;
            }

            onResize({ width: widthDelta, height: heightDelta });
            startPos.current = { x: e.clientX, y: e.clientY };
        };

        const handleMouseUp = () => {
            if (isDragging.current) {
                isDragging.current = false;
                document.body.style.cursor = '';
                document.body.style.userSelect = '';
                onResizeEnd?.();
            }
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [position, onResize, onResizeEnd]);

    return (
        <div
            className={`resize-handle resize-handle-${position}`}
            onMouseDown={handleMouseDown}
        />
    );
};

// Minimized Icon Button for restoring the window
interface MinimizedIconProps {
    onClick: () => void;
}

export const MinimizedIcon: React.FC<MinimizedIconProps> = ({ onClick }) => {
    return (
        <button className="minimized-icon" onClick={onClick} title="Expand Gemini UI Studio">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 3v18M3 12h18" />
                <circle cx="12" cy="12" r="10" strokeWidth="1.5" />
            </svg>
        </button>
    );
};

export default ResizeHandle;
