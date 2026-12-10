/**
 * Modal de reinicio de datos con doble confirmación explícita.
 * Paso 1: Advertencia y confirmación inicial.
 * Paso 2: Escribir la palabra REINICIAR para habilitar la acción definitiva.
 */
import { apiFetch, showToast } from '../shared/api.js';

export function openResetModal({ modalContainer, onResetSuccess }) {
  let step = 1;

  function render() {
    modalContainer.innerHTML = `
      <div class="modal-backdrop" id="reset-backdrop">
        <div class="card modal-dialog animate-pop" style="max-width: 480px;" role="dialog" aria-modal="true">
          <div class="modal-header">
            <h2 style="color: var(--red-600);">⚠️ Reiniciar datos de encuesta</h2>
            <button type="button" class="modal-close" id="close-reset">✕</button>
          </div>

          ${
            step === 1
              ? `
                <p style="font-weight: 700; color: var(--text-secondary); line-height: 1.5;">
                  <strong>Paso 1 de 2:</strong> Esta acción eliminará todas las sesiones, participantes y respuestas acumuladas, y dejará la pantalla de presentación en cero.
                </p>
                <p style="font-size: 0.9rem; color: var(--text-muted); font-weight: 700;">
                  El banco de 18 preguntas y sus configuraciones se conservarán intactos.
                </p>
                <div class="modal-footer">
                  <button type="button" class="btn btn-ghost btn-sm" id="btn-cancel-reset">Cancelar</button>
                  <button type="button" class="btn btn-danger btn-sm" id="btn-step-2">
                    Entiendo, continuar al paso 2 →
                  </button>
                </div>
              `
              : `
                <p style="font-weight: 700; color: var(--red-700); line-height: 1.5;">
                  <strong>Paso 2 de 2 (Confirmación final):</strong> Para confirmar que querés borrar todos los datos de participantes, escribí <code>REINICIAR</code> debajo.
                </p>
                <input
                  id="input-confirm-reset"
                  class="admin-input"
                  type="text"
                  placeholder="Escribí REINICIAR"
                  autocomplete="off"
                />
                <div class="modal-footer">
                  <button type="button" class="btn btn-ghost btn-sm" id="btn-cancel-reset">Cancelar</button>
                  <button type="button" class="btn btn-danger btn-sm" id="btn-confirm-reset" disabled>
                    🗑️ Borrar todos los datos
                  </button>
                </div>
              `
          }
        </div>
      </div>
    `;

    const close = () => {
      modalContainer.innerHTML = '';
    };

    modalContainer.querySelector('#close-reset')?.addEventListener('click', close);
    modalContainer.querySelector('#btn-cancel-reset')?.addEventListener('click', close);
    modalContainer.querySelector('#reset-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'reset-backdrop') close();
    });

    if (step === 1) {
      modalContainer.querySelector('#btn-step-2')?.addEventListener('click', () => {
        step = 2;
        render();
      });
    } else {
      const input = modalContainer.querySelector('#input-confirm-reset');
      const confirmBtn = modalContainer.querySelector('#btn-confirm-reset');

      input.addEventListener('input', () => {
        confirmBtn.disabled = input.value.trim() !== 'REINICIAR';
      });

      confirmBtn.addEventListener('click', async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'Reiniciando...';
        try {
          await apiFetch('/api/admin/reiniciar', {
            method: 'POST',
            body: { confirmacion: 'REINICIAR' },
          });
          showToast('Datos reiniciados. ¡Listo para un nuevo encuentro!', 'success');
          close();
          onResetSuccess?.();
        } catch (err) {
          showToast(err.message, 'error');
          confirmBtn.disabled = false;
          confirmBtn.textContent = '🗑️ Borrar todos los datos';
        }
      });
    }
  }

  render();
}
