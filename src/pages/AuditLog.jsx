/**
 * Página de Bitácora de Auditoría
 * Muestra el historial de acciones del sistema con filtros, stats y detalle expandible
 */

import { useState, useEffect, useCallback } from 'react';
import { FaHistory, FaSearch, FaFilter, FaEye, FaCalendarAlt, FaUser, FaCog, FaChevronDown, FaChevronUp } from 'react-icons/fa';
import DataTable from '@/components/common/DataTable';
import Loading from '@/components/common/Loading';
import PageHeader from '@/components/common/PageHeader';
import { auditService } from '@/services/auditService';
import { useAuth } from '@/hooks/useAuth';
import { downloadBlob } from '@/utils/downloadBlob';
import { showToast } from '@/utils/notifications';
import styles from './AuditLog.module.css';

const ACTION_LABELS = {
  create: 'Creación',
  update: 'Actualización',
  delete: 'Eliminación',
  status_change: 'Cambio de estado',
  assign: 'Asignación',
  bulk: 'Operación masiva',
  import: 'Importación',
  login: 'Inicio de sesión',
  logout: 'Cierre de sesión',
  invite: 'Invitación',
  reset_password: 'Restablecimiento de contraseña',
};

const ACTION_COLORS = {
  create: '#22c55e',
  update: '#3b82f6',
  delete: '#ef4444',
  status_change: '#f59e0b',
  assign: '#8b5cf6',
  bulk: '#ec4899',
  import: '#06b6d4',
  login: '#10b981',
  logout: '#6b7280',
  invite: '#f97316',
  reset_password: '#ef4444',
};

const ENTITY_LABELS = {
  users: 'Usuarios',
  members: 'Miembros',
  groups: 'Grupos',
  students: 'Estudiantes',
  churches: 'Iglesias',
  reports: 'Reportes',
  attendance: 'Asistencia',
  'weekly-metrics': 'Métricas semanales',
  quarterlygoals: 'Metas trimestrales',
  'audit-logs': 'Auditoría',
  'financial-contributions': 'Contribuciones financieras',
};

const AuditLog = () => {
  const { user } = useAuth();
  const churchId = user?.churchId;
  const [exporting, setExporting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedRow, setExpandedRow] = useState(null);
  const [filters, setFilters] = useState({
    entity: '',
    action: '',
    search: '',
    dateFrom: '',
    dateTo: '',
    page: 1,
    limit: 20,
  });
  const [showFilters, setShowFilters] = useState(false);

  const query = useCallback(() => ({
    ...filters,
    dateFrom: filters.dateFrom ? new Date(filters.dateFrom + 'T00:00:00').toISOString() : undefined,
    dateTo: filters.dateTo ? new Date(filters.dateTo + 'T23:59:59.999').toISOString() : undefined,
  }), [filters]);

  const loadLogs = useCallback(async (signal) => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await auditService.getAuditLogs(query(), signal);
      if (!response || signal.aborted) return;
      setLogs(response.data || []);
      setPagination({
        currentPage: response.currentPage,
        totalPages: response.totalPages,
        total: response.total,
        from: response.from,
        to: response.to,
      });
    } catch {
      if (signal.aborted) return;
      setLogs([]);
      setPagination(null);
      setLoadError('No se pudo cargar la bitácora. Verifica los filtros y tus permisos.');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [query]);

  const loadStats = useCallback(async () => {
    try {
      const data = await auditService.getAuditStats(30);
      setStats(data);
    } catch (error) {
      console.error('Error loading audit stats:', error);
    }
  }, []);

  useEffect(() => {
    if (!churchId) return;
    const controller = new AbortController();
    loadLogs(controller.signal);
    return () => controller.abort();
  }, [churchId, loadLogs]);

  useEffect(() => {
    if (churchId) loadStats();
  }, [churchId, loadStats]);

  const exportPage = async () => {
    setExporting(true);
    try {
      downloadBlob(await auditService.exportPage(query()), 'auditoria.csv');
    } catch {
      showToast('No se pudo exportar la página de auditoría', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  const clearFilters = () => {
    setFilters({ entity: '', action: '', search: '', dateFrom: '', dateTo: '', page: 1, limit: 20 });
  };

  const handlePageChange = (newPage) => {
    setFilters((prev) => ({ ...prev, page: newPage }));
  };

  const toggleExpand = (id) => {
    setExpandedRow((prev) => (prev === id ? null : id));
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };


  const columns = [
    {
      key: 'createdAt',
      title: 'Fecha',
      sortable: true,
      type: 'date',
      render: (value) => (
        <div className={styles.dateCell}>
          <FaCalendarAlt className={styles.dateIcon} />
          <span>{formatDate(value)}</span>
        </div>
      ),
    },
    {
      key: 'action',
      title: 'Acción',
      sortable: true,
      render: (value) => (
        <span
          className={styles.actionBadge}
          style={{ backgroundColor: `${ACTION_COLORS[value] || '#6b7280'}20`, color: ACTION_COLORS[value] || '#6b7280' }}
        >
          {ACTION_LABELS[value] || value}
        </span>
      ),
    },
    {
      key: 'entity',
      title: 'Entidad',
      sortable: true,
      render: (value) => (
        <span className={styles.entityBadge}>
          <FaCog className={styles.entityIcon} />
          {ENTITY_LABELS[value] || value}
        </span>
      ),
    },
    {
      key: 'actorName',
      title: 'Actor',
      sortable: false,
      render: (value, item) => (
        <div className={styles.actorCell}>
          <FaUser className={styles.actorIcon} />
          <div>
            <div className={styles.actorName}>{value || 'Sistema'}</div>
            {item.actorEmail && <div className={styles.actorEmail}>{item.actorEmail}</div>}
          </div>
        </div>
      ),
    },
    {
      key: 'entityId',
      title: 'ID',
      sortable: false,
      render: (value) => (
        <code className={styles.entityId}>{value ? value.substring(0, 8) + '...' : '-'}</code>
      ),
    },
  ];

  if (!churchId) {
    return <p role="status">La bitácora requiere una cuenta administrativa con iglesia asignada.</p>;
  }

  if (loading && logs.length === 0) {
    return (
      <div className={styles.page}>
        <PageHeader
          title="Bitácora de Auditoría"
          subtitle="Historial de operaciones de la iglesia"
          icon={<FaHistory />}
        />
        <Loading size="large" />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Bitácora de Auditoría"
        subtitle="Historial de operaciones de la iglesia"
        icon={<FaHistory />}
        actionButton={
          <>
            <button type="button" className={styles.filterToggle} disabled={exporting || loading || Boolean(loadError)} onClick={exportPage}>
              Exportar página CSV
            </button>
            <button type="button" className={styles.filterToggle} aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
              <FaFilter /> Filtros
            </button>
          </>
        }
      />

      {loadError && <p role="alert">{loadError}</p>}

      {/* Estadísticas */}
      {stats && (
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <div className={styles.statValue}>{stats.totalLogs.toLocaleString()}</div>
            <div className={styles.statLabel}>Total registros</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statValue}>{stats.recentLogs24h}</div>
            <div className={styles.statLabel}>Últimas 24 horas</div>
          </div>
          {stats.byAction.slice(0, 3).map((item) => (
            <div key={item.action} className={styles.statCard}>
              <div className={styles.statValue}>{item.count}</div>
              <div className={styles.statLabel}>{ACTION_LABELS[item.action] || item.action}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filtros */}
      {showFilters && (
        <div className={styles.filtersPanel}>
          <div className={styles.filtersRow}>
            <div className={styles.filterGroup}>
              <label className={styles.filterLabel}>Buscar</label>
              <div className={styles.searchInput}>
                <FaSearch className={styles.searchIcon} />
                <input
                  type="text"
                  placeholder="Nombre o email del actor..."
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                />
              </div>
            </div>
            <div className={styles.filterGroup}>
              <label className={styles.filterLabel}>Entidad</label>
              <select
                value={filters.entity}
                onChange={(e) => handleFilterChange('entity', e.target.value)}
                className={styles.filterSelect}
              >
                <option value="">Todas</option>
                {Object.entries(ENTITY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
            <div className={styles.filterGroup}>
              <label className={styles.filterLabel}>Acción</label>
              <select
                value={filters.action}
                onChange={(e) => handleFilterChange('action', e.target.value)}
                className={styles.filterSelect}
              >
                <option value="">Todas</option>
                {Object.entries(ACTION_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
            <div className={styles.filterGroup}>
              <label className={styles.filterLabel}>Desde</label>
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
                className={styles.filterInput}
              />
            </div>
            <div className={styles.filterGroup}>
              <label className={styles.filterLabel}>Hasta</label>
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => handleFilterChange('dateTo', e.target.value)}
                className={styles.filterInput}
              />
            </div>
            <button className={styles.clearButton} onClick={clearFilters}>
              Limpiar
            </button>
          </div>
        </div>
      )}

      {/* Tabla */}
      <div className={styles.tableContainer}>
        <DataTable
          data={logs}
          columns={columns}
          loading={loading}
          pagination={pagination}
          onPageChange={handlePageChange}
          actions={['view']}
          onView={(item) => toggleExpand(item.id)}
          searchable={false}
        />
      </div>

      {/* Detalle expandido */}
      {expandedRow && (
        <div className={styles.detailPanel}>
          <div className={styles.detailHeader}>
            <h3>Detalle del evento de auditoría</h3>
            <button className={styles.closeButton} onClick={() => setExpandedRow(null)}>
              Cerrar
            </button>
          </div>
          {(() => {
            const log = logs.find((l) => l.id === expandedRow);
            if (!log) return null;
            return (
              <div className={styles.detailContent}>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Fecha:</span>
                  <span>{formatDate(log.createdAt)}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Acción:</span>
                  <span
                    className={styles.actionBadge}
                    style={{ backgroundColor: `${ACTION_COLORS[log.action] || '#6b7280'}20`, color: ACTION_COLORS[log.action] || '#6b7280' }}
                  >
                    {ACTION_LABELS[log.action] || log.action}
                  </span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Entidad:</span>
                  <span>{ENTITY_LABELS[log.entity] || log.entity}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>ID Entidad:</span>
                  <code className={styles.entityIdFull}>{log.entityId || "—"}</code>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Actor:</span>
                  <span>{log.actorName}{log.actorRole ? ` (${log.actorRole})` : ''}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Operación</span>
                  <code className={styles.entityIdFull}>{log.operationId || "—"}</code>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};

export default AuditLog;
