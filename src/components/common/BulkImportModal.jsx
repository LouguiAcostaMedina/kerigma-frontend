import React, { useEffect, useId, useState, useRef } from 'react';
import Modal from '@/components/common/Modal';
import api from '@/services/api';
import { showNotification } from '@/utils/notifications';
import PropTypes from 'prop-types';
import './BulkImportModal.css';

const ENTITY_LABELS = {
  members: 'Miembros',
  students: 'Estudiantes Bíblicos',
  groups: 'Grupos',
  users: 'Usuarios',
};

const ENTITY_FIELDS = {
  members: ['firstName', 'lastName', 'email', 'phone', 'dateOfBirth', 'gender', 'maritalStatus', 'address', 'city', 'district', 'baptized', 'spiritualStatus', 'occupation', 'education', 'notes'],
  students: ['firstName', 'lastName', 'email', 'phone', 'dateOfBirth', 'gender', 'address', 'city', 'district', 'program', 'level', 'isBeliever', 'baptized', 'notes'],
  groups: ['name', 'description', 'type', 'category', 'meetingDay', 'meetingTime', 'meetingLocation', 'maxCapacity', 'isOpenToNewMembers'],
  users: ['firstName', 'lastName', 'email', 'password', 'role'],
};

const MAX_IMPORT_ROWS = 500;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const BulkImportModal = ({ isOpen, onClose, entity, groupId, onImported }) => {
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState([]);
  const [isReading, setIsReading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(null);
  const [headers, setHeaders] = useState([]);
  const [isImporting, setIsImporting] = useState(false);
  const [result, setResult] = useState(null);
  const [previewErrors, setPreviewErrors] = useState([]);
  const [groups, setGroups] = useState([]);
  const [groupsStatus, setGroupsStatus] = useState('loading');
  const [selectedGroup, setSelectedGroup] = useState('');
  const [groupsRequest, setGroupsRequest] = useState(0);
  const groupInputId = useId();
  const [step, setStep] = useState('select');
  const fileInputRef = useRef(null);
  const importInFlight = useRef(false);
  const selectionVersion = useRef(0);
  const pendingUpload = useRef(null);
  const previewRows = rows.slice(0, 5);
  const needsGroup = !groupId && (entity === 'members' || entity === 'students');
  const targetGroupId = groupId || selectedGroup;
  const fileSelectionDisabled = isReading || (needsGroup && !targetGroupId);

  useEffect(() => {
    if (!isOpen || !needsGroup) return undefined;
    const controller = new AbortController();
    api.get('/groups', { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setGroups(Array.isArray(data?.data) ? data.data : []);
        setGroupsStatus('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setGroupsStatus('error');
      });
    return () => controller.abort();
  }, [groupsRequest, isOpen, needsGroup]);

  const resetState = () => {
    selectionVersion.current += 1;
    pendingUpload.current?.abort();
    pendingUpload.current = null;
    setUploadPercent(null);
    setFile(null);
    setRows([]);
    setIsReading(false);
    setHeaders([]);
    setIsImporting(false);
    setResult(null);
    setPreviewErrors([]);
    setStep('select');
  };

  const handleClose = () => {
    if (importInFlight.current) return;
    resetState();
    setSelectedGroup('');
    setGroupsStatus('loading');
    onClose();
  };

  const parseCSV = (text) => {
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length === 0) return { headers: [], rows: [] };

    const parseLine = (line) => {
      const result = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inQuotes) {
          if (ch === '"') {
            if (i + 1 < line.length && line[i + 1] === '"') {
              current += '"';
              i++;
            } else {
              inQuotes = false;
            }
          } else {
            current += ch;
          }
        } else {
          if (ch === '"') {
            inQuotes = true;
          } else if (ch === ',') {
            result.push(current.trim());
            current = '';
          } else {
            current += ch;
          }
        }
      }
      result.push(current.trim());
      return result;
    };

    const parsedHeaders = parseLine(lines[0]);
    const parsedRows = lines.slice(1).map(line => {
      const values = parseLine(line);
      const obj = {};
      parsedHeaders.forEach((h, i) => {
        obj[h] = values[i] ?? '';
      });
      return obj;
    });

    return { headers: parsedHeaders, rows: parsedRows };
  };

  const parseExcel = async (selected, signal, onUploadProgress) => {
    const payload = new FormData();
    payload.append('entity', entity);
    payload.append('file', selected);
    const response = await api.post('/import/preview', payload, {
      headers: { 'Content-Type': 'multipart/form-data' },
      signal,
      onUploadProgress,
    });
    return response.data.data;
  };

  const handleFileSelect = async (selected) => {
    if (!selected || (needsGroup && !targetGroupId)) return;

    const version = ++selectionVersion.current;
    pendingUpload.current?.abort();
    const upload = new AbortController();
    pendingUpload.current = upload;
    setUploadPercent(null);
    setIsReading(true);
    setResult(null);

    try {
      if (selected.size > MAX_FILE_BYTES) {
        throw new Error('El archivo no puede pesar más de 5 MB.');
      }
      const ext = selected.name.split('.').pop().toLowerCase();
      let parsed;
      if (ext === 'csv' || ext === 'txt') {
        parsed = parseCSV(await selected.text());
      } else if (ext === 'xlsx' || ext === 'xls') {
        parsed = await parseExcel(selected, upload.signal, ({ loaded, total }) => {
          if (selectionVersion.current === version && total > 0) {
            setUploadPercent(Math.min(100, Math.round(100 * loaded / total)));
          }
        });
      } else {
        throw new Error('Usa un archivo .csv, .txt, .xlsx o .xls.');
      }

      if (selectionVersion.current !== version) return;
      if (parsed.rows.length === 0 || parsed.rows.length > MAX_IMPORT_ROWS) {
        throw new Error(`El archivo debe contener entre 1 y ${MAX_IMPORT_ROWS} filas de datos.`);
      }

      setFile(selected);
      setHeaders(parsed.headers);
      setRows(parsed.rows);
      setPreviewErrors(parsed.errors || []);
      setStep('preview');
    } catch (error) {
      if (selectionVersion.current !== version || error.name === 'AbortError') return;
      const message = error.response?.data?.message || error.message || 'Comprueba el formato del archivo.';
      showNotification({ type: 'error', title: 'Error al leer el archivo', message });
    } finally {
      if (selectionVersion.current === version) {
        pendingUpload.current = null;
        setIsReading(false);
      }
    }
  };

  const handleImport = async () => {
    if (!file || (needsGroup && !targetGroupId) || importInFlight.current) return;

    importInFlight.current = true;

    setIsImporting(true);
    try {
      const payload = { entity, rows };
      if (targetGroupId) payload.groupId = targetGroupId;

      const response = await api.post('/import', payload, {
        validateStatus: status => status === 200 || status === 422,
      });
      const data = response.data?.data;
      if (!data || typeof data.imported !== 'number') {
        throw new Error(response.data?.message || 'Error durante la importación');
      }

      setResult(data);
      setStep('result');

      if (data.imported > 0) {
        showNotification({
          type: 'success',
          title: 'Importación completada',
          message: `${data.imported} registro(s) importado(s) correctamente`,
        });
        onImported?.();
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Error durante la importación';
      showNotification({ type: 'error', title: 'Error de importación', message: msg });
    } finally {
      importInFlight.current = false;
      setIsImporting(false);
    }
  };

  const requiredFields = ENTITY_FIELDS[entity] || [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={`Importar ${ENTITY_LABELS[entity]}`}
      size="large"
      showCloseButton={!isImporting}
      closeOnBackdrop={!isImporting}
      closeOnEscape={!isImporting}
    >
      {step === 'select' && (
        <div className="bulk-import-select">
          <div className="import-info">
            <h4>Formato esperado</h4>
            <p>El archivo debe contener las siguientes columnas:</p>
            <div className="field-tags">
              {requiredFields.map(f => (
                <span key={f} className="field-tag">{f}</span>
              ))}
            </div>
            <p className="import-hint">Archivos soportados: <strong>.csv</strong>, <strong>.xlsx</strong>, <strong>.xls</strong></p>
          </div>

          {needsGroup && (
            <div className="import-group">
              <label htmlFor={groupInputId}>Grupo de destino</label>
              <select id={groupInputId} value={selectedGroup} disabled={groupsStatus !== 'ready' || isReading}
                onChange={event => setSelectedGroup(event.target.value)}>
                <option value="">Selecciona un grupo</option>
                {groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
              </select>
              {groupsStatus === 'loading' && <p role="status">Cargando grupos…</p>}
              {groupsStatus === 'ready' && groups.length === 0 && <p>No hay grupos disponibles para importar.</p>}
              {groupsStatus === 'error' && (
                <button type="button" className="btn-secondary" onClick={() => {
                  setGroupsStatus('loading');
                  setGroupsRequest(request => request + 1);
                }}>Reintentar cargar grupos</button>
              )}
            </div>
          )}
          <button
            type="button"
            className="drop-zone"
            aria-disabled={fileSelectionDisabled}
            onClick={() => { if (!fileSelectionDisabled) fileInputRef.current?.click(); }}
            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const dropped = e.dataTransfer.files?.[0];
              if (!fileSelectionDisabled) void handleFileSelect(dropped);
            }}
          >
            <span className="drop-icon">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                <polyline points="14,2 14,8 20,8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                <line x1="12" y1="18" x2="12" y2="12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                <polyline points="9,15 12,12 15,15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </span>
            <span className="drop-text">Arrastra un archivo aquí o selecciónalo</span>
            <span className="drop-sub">Hasta {MAX_IMPORT_ROWS} filas y 5 MB</span>
          </button>
          {isReading && (
            <div className="import-upload-status">
              <p role="status">
                {uploadPercent === null ? 'Leyendo el archivo…' :
                  uploadPercent < 100 ? 'Subiendo el archivo…' : 'Validando el archivo…'}
              </p>
              {uploadPercent !== null && (
                <progress aria-label="Progreso de carga del archivo" max={100} value={uploadPercent} />
              )}
              <button type="button" className="btn-secondary" onClick={resetState}>
                Cancelar lectura
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls,.txt"
            disabled={fileSelectionDisabled}
            onChange={(event) => {
              const selected = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              void handleFileSelect(selected);
            }}
            className="file-input-hidden"
          />
        </div>
      )}

      {isImporting && <p role="status">Confirmando importación. Espera el resultado antes de cerrar.</p>}

      {step === 'preview' && (
        <div className="bulk-import-preview">
          <div className="preview-header">
            <div className="preview-file-info">
              <span className="preview-file-name">{file?.name}</span>
              <span className="preview-row-count">Vista previa de {previewRows.length} de {rows.length} filas</span>
            </div>
            <div className="preview-actions">
              <button className="btn-secondary" onClick={resetState} disabled={isImporting}>
                Cambiar archivo
              </button>
              <button className="btn-primary" onClick={handleImport} disabled={isImporting}>
                {isImporting ? 'Importando...' : `Importar ${rows.length} ${rows.length === 1 ? 'fila' : 'filas'}`}
              </button>
            </div>
          </div>

          {previewErrors.length > 0 && (
            <div className="result-errors" role="status">
              <p>Revisa las filas con errores. Puedes corregir el archivo o importar las filas válidas.</p>
              <ul>
                {previewErrors.slice(0, 5).map(({ row, message }) => <li key={row}>Fila {row}: {message}</li>)}
              </ul>
              {previewErrors.length > 5 && <p>{previewErrors.length} filas con errores en total.</p>}
            </div>
          )}
          <div className="preview-table-wrapper">
            <table className="preview-table">
              <thead>
                <tr>
                  <th className="row-num-col">#</th>
                  {headers.map(h => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewRows.map((row, i) => (
                  <tr key={i}>
                    <td className="row-num-col">{i + 1}</td>
                    {headers.map(h => (
                      <td key={h}>
                        {entity === 'users' && h.trim().toLowerCase() === 'password' && row[h]
                          ? '••••••'
                          : String(row[h] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {step === 'result' && result && (
        <div className="bulk-import-result">
          <div className="result-summary">
            <div className="result-stat result-stat--success">
              <span className="result-number">{result.imported}</span>
              <span className="result-label">Importados</span>
            </div>
            <div className="result-stat result-stat--skipped">
              <span className="result-number">{result.skipped}</span>
              <span className="result-label">Omitidos</span>
            </div>
          </div>

          {result.errors && result.errors.length > 0 && (
            <div className="result-errors">
              <h4>Errores encontrados:</h4>
              <div className="error-list">
                {result.errors.map((err, i) => (
                  <div key={i} className="error-item">
                    <span className="error-row">Fila {err.row}:</span>
                    <span className="error-message">{err.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="result-actions">
            <button className="btn-secondary" onClick={resetState}>
              Importar otro archivo
            </button>
            <button className="btn-primary" onClick={handleClose}>
              Cerrar
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};

BulkImportModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  entity: PropTypes.oneOf(['members', 'students', 'groups', 'users']).isRequired,
  groupId: PropTypes.string,
  onImported: PropTypes.func,
};

export default BulkImportModal;
