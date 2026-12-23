/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Shield } from 'lucide-react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Layout } from './components/Layout';
import { BrandLogo } from './components/ui/BrandLogo';
import { DashboardView } from './components/DashboardView';
import { ProjectsView } from './components/ProjectsView';
import { WorkforceView } from './components/WorkforceView';
import { CalculatorsView } from './components/CalculatorsView';
import { SmartHouseEstimatorView } from './components/SmartHouseEstimatorView';
import { RoomPlanner3DView } from './components/RoomPlanner3DView';
import { PhotoAnalysisView } from './components/PhotoAnalysisView';
import { EstimatesView } from './components/EstimatesView';
import { DocumentsView } from './components/DocumentsView';
import { InventoryView } from './components/InventoryView';
import { MarketplaceView } from './components/MarketplaceView';
import { CustomersView } from './components/CustomersView';
import { FinanceView } from './components/FinanceView';
import { CalendarView } from './components/CalendarView';
import { AiAssistantView } from './components/AiAssistantView';
import { ClientPortalView } from './components/ClientPortalView';
import { SettingsView } from './components/SettingsView';
import { hashPasscode } from './utils/security';

function LockScreen() {
  const { db, unlockWithRole, notify } = useStore();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    setChecking(true);
    setError('');
    try {
      const hashed = await hashPasscode(pin.trim());
      const effectiveAdminHash = db.security.adminPinHash?.trim() || (await hashPasscode('1234'));
      const effectiveWorkerHash = db.security.workerPinHash?.trim() || (await hashPasscode('0000'));
      if (hashed === effectiveAdminHash) {
        unlockWithRole('admin');
        notify('Administrator sifatida kirildi');
        return;
      }
      if (hashed === effectiveWorkerHash) {
        unlockWithRole('worker');
        notify('Ishchi (Worker) rejimida kirildi', 'info');
        return;
      }
      setError('PIN kod noto‘g‘ri. Qayta urinib ko‘ring.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center usta-ambient-bg text-slate-100 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-[#1E2C47] glass-panel p-8 space-y-6 shadow-2xl">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <BrandLogo size="xl" showText={false} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            USTA PRO <span className="text-[#D4A843]">AI</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Davom etish uchun Admin yoki Ishchi PIN kodini kiriting
          </p>
        </div>

        <form onSubmit={(e) => void handleUnlock(e)} className="space-y-4">
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="PIN kod"
            className="w-full px-4 py-3 rounded-xl border border-[#1E2C47] bg-[#0B1221] text-center text-lg font-mono tracking-[0.4em] text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
          />
          {error && <p className="text-xs text-red-400 text-center">{error}</p>}
          <button
            type="submit"
            disabled={checking}
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium transition-colors"
          >
            {checking ? 'Tekshirilmoqda...' : 'Kirish'}
          </button>
        </form>

        <div className="pt-3 border-t border-[#1E2C47] text-[11px] text-slate-500 flex items-start gap-2 leading-relaxed">
          <Shield className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <span>
            Standart PIN: Admin <span className="font-mono text-slate-400">1234</span> · Ishchi <span className="font-mono text-slate-400">0000</span>. Sozlamalarda o‘zgartirish mumkin.
          </span>
        </div>
      </div>
    </div>
  );
}

function WorkspaceRouter() {
  const { activeSection, isLocked } = useStore();

  if (isLocked) {
    return <LockScreen />;
  }

  let view: React.ReactNode;
  switch (activeSection) {
    case 'dashboard':
      view = <DashboardView />;
      break;
    case 'projects':
      view = <ProjectsView />;
      break;
    case 'workforce':
      view = <WorkforceView />;
      break;
    case 'smart-estimator':
      view = <SmartHouseEstimatorView />;
      break;
    case 'calculators':
      view = <CalculatorsView />;
      break;
    case 'planner-3d':
      view = <RoomPlanner3DView />;
      break;
    case 'photo-ai':
      view = <PhotoAnalysisView />;
      break;
    case 'estimates':
      view = <EstimatesView />;
      break;
    case 'documents':
      view = <DocumentsView />;
      break;
    case 'inventory':
      view = <InventoryView />;
      break;
    case 'marketplace':
      view = <MarketplaceView />;
      break;
    case 'customers':
      view = <CustomersView />;
      break;
    case 'finance':
      view = <FinanceView />;
      break;
    case 'calendar':
      view = <CalendarView />;
      break;
    case 'ai':
      view = <AiAssistantView />;
      break;
    case 'client-portal':
      view = <ClientPortalView />;
      break;
    case 'settings':
      view = <SettingsView />;
      break;
    default:
      view = <DashboardView />;
  }

  return <Layout>{view}</Layout>;
}

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('USTA PRO AI runtime xatosi:', error, info.componentStack);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleResetLocalData = (): void => {
    try {
      window.localStorage.removeItem('usta_pro_ai_db_v1');
    } catch (err) {
      console.error('LocalStorage tozalash xatosi:', err);
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#080E1A] text-slate-100 p-6">
          <div className="w-full max-w-md rounded-2xl border border-[#1E2C47] bg-[#0F172A] p-7 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3">
              <BrandLogo size="md" showText={false} />
              <div>
                <h1 className="text-lg font-bold text-white">Ilovada xatolik yuz berdi</h1>
                <p className="text-xs text-slate-400">
                  Ma’lumotlar yoki komponent yuklashda kutilmagan xato aniqlandi.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-mono text-red-200 break-words">
              {this.state.error.message || 'Noma’lum xatolik'}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
              >
                Sahifani qayta yuklash
              </button>
              <button
                type="button"
                onClick={this.handleResetLocalData}
                className="flex-1 py-2.5 px-4 rounded-xl border border-[#1E2C47] bg-[#0B1221] hover:bg-slate-800 text-slate-200 text-sm font-medium transition-colors"
              >
                Lokal keshni tiklash
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <StoreProvider>
        <WorkspaceRouter />
      </StoreProvider>
    </AppErrorBoundary>
  );
}
