import { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { ADMIN_SIZE_PRESETS, SAMPLE_TILES, TILE_CATEGORY_OPTIONS } from '../data/catalog';
import { isSupabaseConfigured } from '../services/supabaseClient';
import {
  adminSignIn,
  adminSignOut,
  deleteCatalogTile,
  getAdminUserEmail,
  getHiddenDefaultTileIds,
  hideAllDefaultTiles,
  hideDefaultTile,
  restoreDefaultTiles,
  updateCatalogTile,
  uploadCatalogTile,
} from '../services/catalogService';
import { useWorkspace } from '../context/WorkspaceContext';
import type { TileAsset, TileFinish } from '../types';
import { BrandLogo } from '../components/BrandLogo';

/**
 * Hidden Showroom Admin Portal (/smh-admin) — NOT linked anywhere in public navigation.
 * Supports Add, Edit (including photo replacement), Delete, and hiding/restoring default sample tiles.
 */
export function AdminPage() {
  const fileId = useId();
  const editFileId = useId();
  const { catalogTiles, catalogSource, refreshCatalog } = useWorkspace();
  const configured = isSupabaseConfigured();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  // Login form
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  // Add Tile form
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [tileName, setTileName] = useState('');
  const [sizeLabel, setSizeLabel] = useState(ADMIN_SIZE_PRESETS[0].label);
  const [customSizeLabel, setCustomSizeLabel] = useState('');
  const [widthCm, setWidthCm] = useState(ADMIN_SIZE_PRESETS[0].widthCm);
  const [heightCm, setHeightCm] = useState(ADMIN_SIZE_PRESETS[0].heightCm);
  const [categories, setCategories] = useState<string[]>(['Bathroom']);
  const [finish, setFinish] = useState<TileFinish>('satin');
  const [description, setDescription] = useState('');

  // Edit Tile Modal state
  const [editingTile, setEditingTile] = useState<TileAsset | null>(null);
  const [editFile, setEditFile] = useState<File | null>(null);
  const [editPreviewUrl, setEditPreviewUrl] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editSizeLabel, setEditSizeLabel] = useState(ADMIN_SIZE_PRESETS[0].label);
  const [editCustomSize, setEditCustomSize] = useState('');
  const [editWidthCm, setEditWidthCm] = useState(60);
  const [editHeightCm, setEditHeightCm] = useState(60);
  const [editCategories, setEditCategories] = useState<string[]>(['Bathroom']);
  const [editFinish, setEditFinish] = useState<TileFinish>('satin');
  const [editDescription, setEditDescription] = useState('');
  const [updating, setUpdating] = useState(false);

  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [filterCat, setFilterCat] = useState<string>('All');
  const [adminSearch, setAdminSearch] = useState<string>('');
  const [hiddenDefaultsCount, setHiddenDefaultsCount] = useState<number>(
    () => getHiddenDefaultTileIds().length,
  );

  useEffect(() => {
    if (!configured) {
      setCheckingAuth(false);
      return;
    }
    getAdminUserEmail()
      .then(setAdminEmail)
      .finally(() => setCheckingAuth(false));
  }, [configured]);

  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  useEffect(() => {
    return () => {
      if (editPreviewUrl) URL.revokeObjectURL(editPreviewUrl);
    };
  }, [editPreviewUrl]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSigningIn(true);
    const res = await adminSignIn(emailInput.trim(), passwordInput);
    setSigningIn(false);
    if (!res.ok) {
      setAuthError(res.error || 'Invalid credentials.');
      return;
    }
    setAdminEmail(res.email || emailInput.trim());
    setPasswordInput('');
    await refreshCatalog();
  };

  const handleLogout = async () => {
    await adminSignOut();
    setAdminEmail(null);
  };

  const handleFileChange = (file: File | null) => {
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setSelectedFile(file);
    setFilePreviewUrl(file ? URL.createObjectURL(file) : null);
    if (file && !tileName.trim()) {
      setTileName(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
    }
  };

  const toggleCategory = (cat: string) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const handleSizePreset = (label: string) => {
    setSizeLabel(label);
    const found = ADMIN_SIZE_PRESETS.find((p) => p.label === label);
    if (found) {
      setWidthCm(found.widthCm);
      setHeightCm(found.heightCm);
    }
  };

  const handleAddTile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!selectedFile) {
      setStatusMsg({ type: 'error', text: 'Please select a tile photo first.' });
      return;
    }
    if (!tileName.trim()) {
      setStatusMsg({ type: 'error', text: 'Please enter a tile name.' });
      return;
    }
    if (!categories.length) {
      setStatusMsg({ type: 'error', text: 'Please select at least one category.' });
      return;
    }

    const finalSizeLabel =
      sizeLabel === 'Custom' ? customSizeLabel.trim() || `${widthCm}×${heightCm} cm` : sizeLabel;

    setSaving(true);
    try {
      await uploadCatalogTile({
        file: selectedFile,
        name: tileName,
        sizeLabel: finalSizeLabel,
        widthCm,
        heightCm,
        categories,
        finish,
        description,
      });
      await refreshCatalog();
      setStatusMsg({
        type: 'success',
        text: `"${tileName.trim()}" added! Customers can now see it live in the Tile Gallery & Visualizer.`,
      });
      handleFileChange(null);
      setTileName('');
      setDescription('');
      setCustomSizeLabel('');
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to upload tile.',
      });
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (tile: TileAsset) => {
    setStatusMsg(null);
    setEditingTile(tile);
    setEditFile(null);
    if (editPreviewUrl) URL.revokeObjectURL(editPreviewUrl);
    setEditPreviewUrl(null);
    setEditName(tile.name);

    const matchedPreset = ADMIN_SIZE_PRESETS.find((p) => p.label === tile.sizeLabel);
    if (matchedPreset) {
      setEditSizeLabel(matchedPreset.label);
      setEditCustomSize('');
    } else {
      setEditSizeLabel('Custom');
      setEditCustomSize(tile.sizeLabel || `${tile.widthCm || 60}×${tile.heightCm || 60} cm`);
    }
    setEditWidthCm(tile.widthCm || 60);
    setEditHeightCm(tile.heightCm || 60);
    setEditCategories(tile.categories && tile.categories.length ? [...tile.categories] : ['Bathroom']);
    setEditFinish(tile.finish || 'satin');
    setEditDescription(tile.description || '');
  };

  const closeEditModal = () => {
    setEditingTile(null);
    setEditFile(null);
    if (editPreviewUrl) URL.revokeObjectURL(editPreviewUrl);
    setEditPreviewUrl(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTile) return;
    if (!editName.trim()) {
      setStatusMsg({ type: 'error', text: 'Tile name cannot be empty.' });
      return;
    }
    if (!editCategories.length) {
      setStatusMsg({ type: 'error', text: 'Select at least one category.' });
      return;
    }

    const finalSize =
      editSizeLabel === 'Custom'
        ? editCustomSize.trim() || `${editWidthCm}×${editHeightCm} cm`
        : editSizeLabel;

    setUpdating(true);
    setStatusMsg(null);
    try {
      await updateCatalogTile({
        existing: editingTile,
        newFile: editFile,
        name: editName,
        sizeLabel: finalSize,
        widthCm: editWidthCm,
        heightCm: editHeightCm,
        categories: editCategories,
        finish: editFinish,
        description: editDescription,
      });
      await refreshCatalog();
      setStatusMsg({ type: 'success', text: `"${editName.trim()}" updated successfully.` });
      closeEditModal();
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update tile.',
      });
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async (tile: TileAsset) => {
    if (tile.isSample) {
      if (!window.confirm(`Hide default tile "${tile.name}"? You can restore defaults anytime.`)) {
        return;
      }
      hideDefaultTile(tile.id);
      setHiddenDefaultsCount(getHiddenDefaultTileIds().length);
      await refreshCatalog();
      setStatusMsg({
        type: 'success',
        text: `Default tile "${tile.name}" removed from view. (Click "Restore Default Tiles" anytime to bring it back.)`,
      });
      return;
    }

    if (!window.confirm(`Permanently delete "${tile.name}" from the showroom catalog?`)) return;
    setStatusMsg(null);
    setDeletingId(tile.id);
    try {
      await deleteCatalogTile(tile);
      await refreshCatalog();
      setStatusMsg({ type: 'success', text: `"${tile.name}" deleted from showroom catalog.` });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not delete tile.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleHideAllDefaults = async () => {
    if (!window.confirm('Remove all 3 default sample tiles from view?')) return;
    hideAllDefaultTiles();
    setHiddenDefaultsCount(SAMPLE_TILES.length);
    await refreshCatalog();
    setStatusMsg({ type: 'success', text: 'All default sample tiles removed.' });
  };

  const handleRestoreDefaults = async () => {
    restoreDefaultTiles();
    setHiddenDefaultsCount(0);
    await refreshCatalog();
    setStatusMsg({ type: 'success', text: 'Default sample tiles restored.' });
  };

  const showingSampleTiles = catalogTiles.some((t) => t.isSample);
  const searchQuery = adminSearch.trim().toLowerCase();
  const visibleTiles = catalogTiles.filter((t) => {
    const catOk = filterCat === 'All' || (t.categories || []).includes(filterCat);
    const queryOk =
      !searchQuery ||
      t.name.toLowerCase().includes(searchQuery) ||
      (t.sizeLabel || '').toLowerCase().includes(searchQuery) ||
      (t.finish || '').toLowerCase().includes(searchQuery) ||
      (t.description || '').toLowerCase().includes(searchQuery) ||
      (t.categories || []).some((c) => c.toLowerCase().includes(searchQuery));
    return catOk && queryOk;
  });

  if (checkingAuth) {
    return (
      <div className="container workspace-page" style={{ textAlign: 'center', paddingBlock: 72 }}>
        <Loader2 size={24} className="spin" color="var(--accent)" style={{ margin: '0 auto' }} />
      </div>
    );
  }

  if (!configured) {
    return (
      <div className="container workspace-page" style={{ maxWidth: 680 }}>
        <div className="card panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <BrandLogo variant="horizontal" />
          <h1 className="display-title" style={{ fontSize: '2rem' }}>
            Showroom Admin Setup Required
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.6 }}>
            Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{' '}
            <code>frontend/.env</code> and restart <code>npm run dev</code>.
          </p>
        </div>
      </div>
    );
  }

  if (!adminEmail) {
    return (
      <div className="container workspace-page" style={{ maxWidth: 440, paddingBlock: 56 }}>
        <form
          onSubmit={handleLogin}
          className="card panel-card"
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <BrandLogo variant="stacked" />
            <span className="badge badge-accent">
              <Lock size={12} /> Showroom Admin Access
            </span>
          </div>

          <div>
            <label htmlFor="admin-email" className="field-label">
              Admin Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              className="text-input"
              placeholder="admin@singlamarblehouse.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="admin-pass" className="field-label">
              Password
            </label>
            <input
              id="admin-pass"
              type="password"
              required
              autoComplete="current-password"
              className="text-input"
              placeholder="••••••••"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
            />
          </div>

          {authError && (
            <div className="banner banner-error" role="alert">
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>{authError}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-full" disabled={signingIn}>
            {signingIn ? <Loader2 size={16} className="spin" /> : <Lock size={15} />}
            {signingIn ? 'Signing in…' : 'Sign In'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="container workspace-page">
      <div className="workspace-header">
        <div>
          <span className="eyebrow">Singla Marble House — Private Admin Portal</span>
          <h1 className="display-title" style={{ fontSize: 'clamp(1.8rem, 4vw, 2.5rem)', marginTop: 4 }}>
            Manage Showroom Tile Catalog
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Signed in as <strong>{adminEmail}</strong> · Source:{' '}
            {catalogSource === 'supabase' ? 'Live Cloud Catalog' : 'Sample Fallback'}
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
          <LogOut size={14} /> Sign Out
        </button>
      </div>

      {statusMsg && (
        <div
          className={`banner ${statusMsg.type === 'error' ? 'banner-error' : 'banner-success'}`}
          style={{ marginBottom: 18 }}
          role="status"
        >
          {statusMsg.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="admin-grid">
        {/* Add New Tile Form */}
        <form onSubmit={handleAddTile} className="card panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 className="panel-title">
            <Plus size={16} color="var(--accent)" /> Add New Showroom Tile
          </h2>

          <div>
            <input
              id={fileId}
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              className="sr-only"
              onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
            />
            <label htmlFor={fileId} className="dropzone" style={{ cursor: 'pointer', minHeight: 130 }}>
              {filePreviewUrl ? (
                <img
                  src={filePreviewUrl}
                  alt="Tile preview"
                  style={{ width: 96, height: 96, borderRadius: 10, objectFit: 'cover' }}
                />
              ) : (
                <UploadCloud size={24} color="var(--accent)" />
              )}
              <span className="dropzone-title">
                {selectedFile ? selectedFile.name : 'Tap to upload flat tile photo'}
              </span>
              <span className="dropzone-sub">JPG, PNG, or WEBP</span>
            </label>
          </div>

          <div>
            <label htmlFor="tile-name" className="field-label">
              Tile Name
            </label>
            <input
              id="tile-name"
              type="text"
              required
              className="text-input"
              placeholder="e.g. Statuario Glossy White"
              value={tileName}
              onChange={(e) => setTileName(e.target.value)}
            />
          </div>

          <div className="controls-2col">
            <div>
              <label htmlFor="tile-size" className="field-label">
                Size Category
              </label>
              <select
                id="tile-size"
                className="select-input"
                value={sizeLabel}
                onChange={(e) => handleSizePreset(e.target.value)}
              >
                {ADMIN_SIZE_PRESETS.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label}
                  </option>
                ))}
                <option value="Custom">Custom Size</option>
              </select>
            </div>
            <div>
              <label htmlFor="tile-finish" className="field-label">
                Finish
              </label>
              <select
                id="tile-finish"
                className="select-input"
                value={finish}
                onChange={(e) => setFinish(e.target.value as TileFinish)}
              >
                <option value="matte">Matte</option>
                <option value="satin">Satin</option>
                <option value="glossy">Glossy</option>
              </select>
            </div>
          </div>

          {sizeLabel === 'Custom' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <input
                type="text"
                className="text-input"
                placeholder="Display label (e.g. 800×1600 mm)"
                value={customSizeLabel}
                onChange={(e) => setCustomSizeLabel(e.target.value)}
              />
              <div className="controls-2col">
                <input
                  type="number"
                  min={10}
                  max={300}
                  className="text-input"
                  placeholder="Width (cm)"
                  value={widthCm}
                  onChange={(e) => setWidthCm(Number(e.target.value))}
                />
                <input
                  type="number"
                  min={10}
                  max={300}
                  className="text-input"
                  placeholder="Height (cm)"
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value))}
                />
              </div>
            </div>
          )}

          <div>
            <div className="field-label">Categories (select all that apply)</div>
            <div className="room3d-chips">
              {TILE_CATEGORY_OPTIONS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`chip-btn${categories.includes(cat) ? ' active' : ''}`}
                  onClick={() => toggleCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="tile-desc" className="field-label">
              Short Note (optional)
            </label>
            <input
              id="tile-desc"
              type="text"
              className="text-input"
              placeholder="e.g. Ideal for luxury bathroom walls"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-accent btn-full" disabled={saving}>
            {saving ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
            {saving ? 'Uploading to Showroom…' : 'Publish Tile to Gallery'}
          </button>
        </form>

        {/* Manage Existing Tiles */}
        <section className="card panel-card">
          <div className="panel-title-row" style={{ flexWrap: 'wrap' }}>
            <h2 className="panel-title">Showroom Tiles ({visibleTiles.length})</h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {showingSampleTiles && (
                <button type="button" className="btn btn-danger btn-sm" onClick={handleHideAllDefaults}>
                  <EyeOff size={13} /> Remove Default Tiles
                </button>
              )}
              {hiddenDefaultsCount > 0 && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleRestoreDefaults}>
                  <RotateCcw size={13} /> Restore Defaults
                </button>
              )}
            </div>
          </div>

          <div className="tp-search-wrap" style={{ marginBottom: 12 }}>
            <Search size={15} className="tp-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="text-input tp-search-input"
              placeholder="Search tiles by name, size, finish or category…"
              aria-label="Search showroom tiles"
              value={adminSearch}
              onChange={(e) => setAdminSearch(e.target.value)}
            />
            {adminSearch && (
              <button
                type="button"
                className="tp-search-clear"
                aria-label="Clear search"
                onClick={() => setAdminSearch('')}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="room3d-chips" style={{ marginBottom: 14 }}>
            {['All', ...TILE_CATEGORY_OPTIONS].map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip-btn${filterCat === cat ? ' active' : ''}`}
                onClick={() => setFilterCat(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {visibleTiles.length === 0 ? (
            <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              {adminSearch.trim()
                ? `No tiles match "${adminSearch.trim()}". Try clearing the search.`
                : 'No tiles here right now. Upload your first showroom tile using the form on the left!'}
            </div>
          ) : (
            <div className="admin-tile-list">
              {visibleTiles.map((tile) => (
                <div key={tile.id} className="admin-tile-row">
                  <img src={tile.src} alt={tile.name} className="admin-tile-thumb" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.9rem' }}>{tile.name}</strong>
                      {tile.isSample && (
                        <span className="badge" style={{ fontSize: '0.65rem' }}>
                          Default
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {tile.sizeLabel || `${tile.widthCm || 60}×${tile.heightCm || 60} cm`} ·{' '}
                      <span style={{ textTransform: 'capitalize' }}>{tile.finish || 'satin'}</span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                      {(tile.categories || []).map((c) => (
                        <span key={c} className="badge" style={{ fontSize: '0.68rem' }}>
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    {tile.isCatalogTile && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        aria-label={`Edit ${tile.name}`}
                        title="Edit tile"
                        onClick={() => openEditModal(tile)}
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={deletingId === tile.id}
                      aria-label={tile.isSample ? `Remove default tile ${tile.name}` : `Delete ${tile.name}`}
                      title={tile.isSample ? 'Remove default tile' : 'Delete tile'}
                      onClick={() => handleDelete(tile)}
                    >
                      {deletingId === tile.id ? <Loader2 size={14} className="spin" /> : <Trash2 size={14} />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Edit Uploaded Tile Modal */}
      {editingTile && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editingTile.name}`}
          onClick={closeEditModal}
        >
          <form
            onSubmit={handleSaveEdit}
            className="card panel-card modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panel-title-row">
              <h2 className="panel-title">Edit Tile Details</h2>
              <button
                type="button"
                className="zoom-icon-btn"
                aria-label="Close edit dialog"
                onClick={closeEditModal}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <img
                src={editPreviewUrl || editingTile.src}
                alt={editingTile.name}
                style={{ width: 68, height: 68, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--border-strong)' }}
              />
              <div>
                <input
                  id={editFileId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    if (editPreviewUrl) URL.revokeObjectURL(editPreviewUrl);
                    setEditFile(f);
                    setEditPreviewUrl(f ? URL.createObjectURL(f) : null);
                  }}
                />
                <label htmlFor={editFileId} className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <UploadCloud size={14} /> Replace Photo
                </label>
                {editFile && (
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    New: {editFile.name}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="edit-tile-name" className="field-label">
                Tile Name
              </label>
              <input
                id="edit-tile-name"
                type="text"
                required
                className="text-input"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>

            <div className="controls-2col">
              <div>
                <label htmlFor="edit-tile-size" className="field-label">
                  Size Category
                </label>
                <select
                  id="edit-tile-size"
                  className="select-input"
                  value={editSizeLabel}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditSizeLabel(val);
                    const found = ADMIN_SIZE_PRESETS.find((p) => p.label === val);
                    if (found) {
                      setEditWidthCm(found.widthCm);
                      setEditHeightCm(found.heightCm);
                    }
                  }}
                >
                  {ADMIN_SIZE_PRESETS.map((p) => (
                    <option key={p.label} value={p.label}>
                      {p.label}
                    </option>
                  ))}
                  <option value="Custom">Custom Size</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-tile-finish" className="field-label">
                  Finish
                </label>
                <select
                  id="edit-tile-finish"
                  className="select-input"
                  value={editFinish}
                  onChange={(e) => setEditFinish(e.target.value as TileFinish)}
                >
                  <option value="matte">Matte</option>
                  <option value="satin">Satin</option>
                  <option value="glossy">Glossy</option>
                </select>
              </div>
            </div>

            {editSizeLabel === 'Custom' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <input
                  type="text"
                  className="text-input"
                  placeholder="Display label (e.g. 800×1600 mm)"
                  value={editCustomSize}
                  onChange={(e) => setEditCustomSize(e.target.value)}
                />
                <div className="controls-2col">
                  <input
                    type="number"
                    min={10}
                    max={300}
                    className="text-input"
                    value={editWidthCm}
                    onChange={(e) => setEditWidthCm(Number(e.target.value))}
                  />
                  <input
                    type="number"
                    min={10}
                    max={300}
                    className="text-input"
                    value={editHeightCm}
                    onChange={(e) => setEditHeightCm(Number(e.target.value))}
                  />
                </div>
              </div>
            )}

            <div>
              <div className="field-label">Categories</div>
              <div className="room3d-chips">
                {TILE_CATEGORY_OPTIONS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`chip-btn${editCategories.includes(cat) ? ' active' : ''}`}
                    onClick={() =>
                      setEditCategories((prev) =>
                        prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
                      )
                    }
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="edit-tile-desc" className="field-label">
                Short Note (optional)
              </label>
              <input
                id="edit-tile-desc"
                type="text"
                className="text-input"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={closeEditModal}>
                Cancel
              </button>
              <button type="submit" className="btn btn-accent" style={{ flex: 1 }} disabled={updating}>
                {updating ? <Loader2 size={15} className="spin" /> : null}
                {updating ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
