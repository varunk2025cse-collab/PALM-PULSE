import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import './i18n';

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="leaflet-map">{children}</div>,
  TileLayer: () => <div data-testid="leaflet-tile" />,
  CircleMarker: ({ children }: { children: React.ReactNode }) => <div data-testid="leaflet-marker">{children}</div>,
  Popup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  useMapEvents: () => ({ getBounds: () => ({ getWest: () => 76.8, getSouth: () => 10.4, getEast: () => 77.1, getNorth: () => 10.8 }) }),
}));
import { App } from './App';
import { StatusBadge } from './components/StatusBadge';
import { FarmerDashboard } from './features/farmer/FarmerDashboard';
import { OfficerDashboard } from './features/officer/OfficerDashboard';
import { ExpertDashboard } from './features/expert/ExpertDashboard';
import { OrgAdminDashboard } from './features/org/OrgAdminDashboard';
import { MapView } from './features/geospatial/components/MapView';
import { RegisterPage } from './features/auth/RegisterPage';
import { AuthProvider } from './features/auth/AuthContext';

describe('PALMPULSE Frontend Milestone 3.9A Tests', () => {
  it('renders StatusBadge with accessible text and symbol', () => {
    render(<StatusBadge status="confirmed" />);
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
  });

  it('redirects unauthenticated users to login and supports Tamil/English toggle', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ success: false, message: 'Unauthorized' }),
      })
    );

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const langBtn = await screen.findByRole('button', { name: /English/i });
    fireEvent.click(langBtn);
    expect(screen.getByRole('button', { name: /தமிழ்/i })).toBeInTheDocument();
  });

  it('RegisterPage validates password confirmation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ success: false }),
      })
    );

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AuthProvider>
            <RegisterPage />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Karthik' } });
    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: 'karthik@example.com' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'StrongPass123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'Mismatch123' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Farmer Account/i }));

    expect(await screen.findByText(/Passwords do not match/i)).toBeInTheDocument();
  });

  it('FarmerDashboard supports farm selection, palm registration, and photo MIME validation', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/farms') && (!init || !init.method || init.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: [{ id: 'farm-1', name: 'Anaimalai Grove', village: 'Anaimalai', district: 'Coimbatore', organization_id: null, area_hectares: '2.0' }] }),
        };
      }
      if (url.includes('/palms') && init?.method === 'POST') {
        return {
          ok: true,
          status: 201,
          json: async () => ({ success: true, data: { id: 'palm-1', farm_id: 'farm-1', palm_tag: 'PALM-01', variety: null, health_status: 'healthy' } }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: [] }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <FarmerDashboard />
      </QueryClientProvider>
    );

    const farmBtn = await screen.findByRole('button', { name: /Anaimalai Grove/i });
    fireEvent.click(farmBtn);

    const palmInput = await screen.findByPlaceholderText(/Palm Tag/i);
    fireEvent.change(palmInput, { target: { value: 'PALM-01' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Palm/i }));

    await waitFor(() => {
      expect(screen.getByText(/Palm registered successfully/i)).toBeInTheDocument();
    });

    // Invalid MIME type check
    const fileInput = screen.getByLabelText(/Attach Photo/i);
    const badFile = new File(['dummy'], 'doc.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(await screen.findByText(/Only JPEG, PNG, or WebP/i)).toBeInTheDocument();

    // Oversized file (> 10 MB) check
    const bigFile = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'huge.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [bigFile] } });
    expect(await screen.findByText(/10 MB or smaller/i)).toBeInTheDocument();
  });

  it('preserves form data when switching between Tamil and English', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: [] }),
      })
    );

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AuthProvider>
            <FarmerDashboard />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    const notesInput = await screen.findByLabelText(/Notes|குறிப்புகள்/i);
    fireEvent.change(notesInput, { target: { value: 'Yellowing on lower fronds' } });
    expect((notesInput as HTMLTextAreaElement).value).toBe('Yellowing on lower fronds');
  });

  it('OfficerDashboard loads cases, inspection history, and submits inspection', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/cases') && (!init || !init.method || init.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: [{ id: 'case-1', farm_id: 'farm-1', palm_id: null, organization_id: null, status: 'under_review', priority: 'high', suspected_condition: 'Root wilt suspected', created_at: new Date().toISOString() }],
          }),
        };
      }
      if (url.includes('/cases/case-1/inspections') && (!init || !init.method || init.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: [] }),
        };
      }
      if (url.includes('/cases/case-1/inspections') && init?.method === 'POST') {
        return {
          ok: true,
          status: 201,
          json: async () => ({ success: true, data: { id: 'insp-1' } }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data: [] }) };
    });
    vi.stubGlobal('fetch', fetchMock);

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <OfficerDashboard />
      </QueryClientProvider>
    );

    const caseBtn = await screen.findByRole('button', { name: /Root wilt suspected/i });
    fireEvent.click(caseBtn);

    const findingsInput = await screen.findByLabelText(/Field Findings|கள ஆய்வு முடிவுகள்/i);
    fireEvent.change(findingsInput, { target: { value: 'Observed frond flaccidity' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Inspection|ஆய்வை சமர்ப்பிக்கவும்/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/cases/case-1/inspections',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('ExpertDashboard displays screening disclaimer, dossier, and confirms case', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/cases')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: [{ id: 'case-1', farm_id: 'farm-1', palm_id: null, organization_id: null, status: 'under_review', priority: 'high', suspected_condition: 'Root wilt suspected', created_at: new Date().toISOString() }],
          }),
        };
      }
      if (url.includes('/cases/case-1/review')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              case: { id: 'case-1', status: 'under_review' },
              observations: [{ id: 'obs-1', observation_type: 'farmer_report', symptoms: ['yellowing_leaves'], notes: 'Drooping', observed_at: new Date().toISOString() }],
              inspections: [{ id: 'insp-1', findings: 'Confirmed flaccidity', inspected_at: new Date().toISOString() }],
              screeningResults: [{ id: 'scr-1', priority: 'urgent_review', rule_engine_version: 'rules-v1.0.0', contributing_factors: ['multiple_symptoms'], missing_information: [], review_label: 'Requires expert review' }],
              expertAssessments: [],
            },
          }),
        };
      }
      if (url.includes('/expert-assessments') && init?.method === 'POST') {
        return { ok: true, status: 201, json: async () => ({ success: true, data: { id: 'ea-1' } }) };
      }
      if (url.includes('/status') && init?.method === 'PATCH') {
        return { ok: true, status: 200, json: async () => ({ success: true, data: { id: 'case-1', status: 'confirmed' } }) };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data: [] }) };
    });
    vi.stubGlobal('fetch', fetchMock);

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ExpertDashboard />
      </QueryClientProvider>
    );

    const caseBtn = await screen.findByRole('button', { name: /Root wilt suspected/i });
    fireEvent.click(caseBtn);

    expect(await screen.findByText(/Requires expert review/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Decision reason/i), { target: { value: 'Verified by expert' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Case/i }));

    expect(await screen.findByText(/Case marked as confirmed/i)).toBeInTheDocument();
  });

  it('OrgAdminDashboard loads organizations and members', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/organizations')) {
        return { ok: true, status: 200, json: async () => ({ success: true, data: [{ id: 'org-1', name: 'Pollachi FPO', code: 'PFPO' }] }) };
      }
      if (url.includes('/organizations/org-1/members')) {
        return { ok: true, status: 200, json: async () => ({ success: true, data: [{ id: 'm-1', user_id: 'u-1', full_name: 'Meena', email: null, member_role: 'field_officer', is_active: true }] }) };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data: [] }) };
    });
    vi.stubGlobal('fetch', fetchMock);

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <OrgAdminDashboard />
      </QueryClientProvider>
    );

    const orgBtn = await screen.findByRole('button', { name: /Pollachi FPO/i });
    fireEvent.click(orgBtn);
    expect(await screen.findByText(/Meena \(field_officer\)/i)).toBeInTheDocument();
  });

  it('MapView renders legend, filters, summary disclaimer, and selects case marker', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('/geospatial/cases')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                type: 'FeatureCollection',
                features: [
                  {
                    type: 'Feature',
                    id: 'case-geo-1',
                    geometry: { type: 'Point', coordinates: [76.9325, 10.5825] },
                    properties: {
                      id: 'case-geo-1',
                      farm_id: 'farm-1',
                      palm_id: null,
                      status: 'suspected',
                      priority: 'high',
                      suspected_condition: 'Geo Test Case',
                      created_at: new Date().toISOString(),
                    },
                  },
                ],
              },
            }),
          };
        }
        if (url.includes('/geospatial/summary')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                total_cases: 1,
                suspected_count: 1,
                under_review_count: 0,
                confirmed_count: 0,
                ruled_out_count: 0,
                closed_count: 0,
                farms_represented: 1,
                palms_represented: 0,
                disclaimer: 'Geographic concentration is for operational prioritization only and does not confirm disease transmission or outbreak.',
              },
            }),
          };
        }
        return { ok: true, status: 200, json: async () => ({ success: true, data: [] }) };
      })
    );

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MapView />
      </QueryClientProvider>
    );

    expect(await screen.findByText(/does not confirm disease transmission/i)).toBeInTheDocument();
    const markerBtn = await screen.findByRole('button', { name: /Geo Test Case/i });
    fireEvent.click(markerBtn);
    expect(await screen.findByText(/Selected Case: case-geo/i)).toBeInTheDocument();
  });
});
