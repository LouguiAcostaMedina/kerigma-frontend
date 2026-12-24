/**
 * Componente Modal Reutilizable
 * Modal genérico con diferentes tamaños y funcionalidades
 */

import { useEffect, useCallback, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { FaTimes } from 'react-icons/fa';
import PropTypes from 'prop-types';
import styles from './Modal.module.css';

const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  size = 'medium',
  showCloseButton = true,
  closeOnBackdrop = true,
  closeOnEscape = true,
  className = ''
}) => {
  const dialogRef = useRef(null);
  const titleId = useId();

  // Manejar tecla Escape
  const handleEscape = useCallback((e) => {
    if (closeOnEscape && e.key === 'Escape') {
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (dialogs[dialogs.length - 1] === dialogRef.current) onClose();
    }
  }, [closeOnEscape, onClose]);

  // Manejar clic en backdrop
  const handleBackdropClick = useCallback((e) => {
    if (closeOnBackdrop && e.target === e.currentTarget) {
      onClose();
    }
  }, [closeOnBackdrop, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (!dialogRef.current?.contains(previouslyFocused)) {
      dialogRef.current?.focus({ preventScroll: true });
    }

    return () => {
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !closeOnEscape) return;
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, closeOnEscape, handleEscape]);

  const keepTabInside = (event) => {
    if (event.key !== 'Tab') return;
    const dialog = event.currentTarget;
    const candidates = Array.from(
      dialog.querySelectorAll('button, input, select, textarea, a[href], [tabindex], [contenteditable]')
    ).filter(element => element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length);
    const first = candidates[0];
    const last = candidates.at(-1);
    const focused = document.activeElement;

    if (!first || focused === dialog || (event.shiftKey ? focused === first : focused === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  };

  // No renderizar si el modal no está abierto
  if (!isOpen) return null;

  // Normalizar tamaños: aceptar 'fullscreen' y 'full-screen', mapear 'xl'/'md'/'sm' a válidos
  const SIZE_ALIASES = { fullscreen: 'full-screen', xl: 'extra-large', md: 'medium', sm: 'small' };
  const normalizedSize = SIZE_ALIASES[size] || size;
  const isFullScreen = normalizedSize === 'full-screen';
  const sizeClass = isFullScreen ? '' : normalizedSize === 'extra-large' ? styles.extraLarge : styles[normalizedSize] || '';

  // Contenido del modal
  const modalContent = (
    <div
      className={styles.modalOverlay}
      data-size={isFullScreen ? 'full-screen' : undefined}
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : 'Diálogo'}
        tabIndex={-1}
        className={`${styles.modalContainer} ${sizeClass} ${className}`}
        onKeyDown={keepTabInside}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header del modal */}
        {(title || showCloseButton) && (
          <div className={styles.modalHeader}>
            {title && (
              <h2 id={titleId} className={styles.modalTitle}>{title}</h2>
            )}
            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                className={styles.closeButton}
                aria-label="Cerrar modal"
              >
                <FaTimes />
              </button>
            )}
          </div>
        )}

        {/* Contenido del modal */}
        <div className={styles.modalContent}>
          {children}
        </div>
      </div>
    </div>
  );

  // Renderizar usando portal
  return createPortal(modalContent, document.body);
};

Modal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  title: PropTypes.string,
  children: PropTypes.node.isRequired,
  size: PropTypes.oneOf(['small', 'sm', 'medium', 'md', 'large', 'xl', 'extra-large', 'fullscreen', 'full-screen']),
  showCloseButton: PropTypes.bool,
  closeOnBackdrop: PropTypes.bool,
  closeOnEscape: PropTypes.bool,
  className: PropTypes.string
};

export default Modal;