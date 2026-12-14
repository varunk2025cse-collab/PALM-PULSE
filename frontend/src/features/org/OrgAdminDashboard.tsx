import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { MapView } from '../geospatial/components/MapView';
import { apiRequest } from '../../lib/apiClient';
import { CaseItem, Farm } from '../../types/api';

interface OrgMember {
  id: string;
  user_id: string;
  full_name: string;
  email: string | null;
  member_role: string;
  is_active: boolean;
}

export function OrgAdminDashboard() {
  const [selectedOrgId, setSelectedOrgId] = useState('');

  const orgsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: () => apiRequest<Array<{ id: string; name: string; code: string }>>('/organizations'),
  });
  const farmsQuery = useQuery({ queryKey: ['farms'], queryFn: () => apiRequest<Farm[]>('/farms') });
  const casesQuery = useQuery({ queryKey: ['cases'], queryFn: () => apiRequest<CaseItem[]>('/cases') });

  const membersQuery = useQuery({
    queryKey: ['org-members', selectedOrgId],
    queryFn: () => apiRequest<OrgMember[]>(`/organizations/${selectedOrgId}/members`),
    enabled: Boolean(selectedOrgId),
  });

  return (
    <div className="mx-auto max-w-3xl p-4 space-y-6">
      <h1 className="text-2xl font-bold text-[#166534]">Organization Administration</h1>

      <div className="grid grid-cols-3 gap-3">
        <div className="p-4 bg-white rounded-lg border">
          <p className="text-xs text-gray-500">Organizations</p>
          <p className="text-2xl font-bold">{orgsQuery.data?.length ?? 0}</p>
        </div>
        <div className="p-4 bg-white rounded-lg border">
          <p className="text-xs text-gray-500">Farms</p>
          <p className="text-2xl font-bold">{farmsQuery.data?.length ?? 0}</p>
        </div>
        <div className="p-4 bg-white rounded-lg border">
          <p className="text-xs text-gray-500">Cases</p>
          <p className="text-2xl font-bold">{casesQuery.data?.length ?? 0}</p>
        </div>
      </div>

      <section className="p-4 bg-white rounded-xl border border-green-100 space-y-3">
        <h2 className="text-lg font-semibold">Organizations</h2>
        <ul className="space-y-2">
          {orgsQuery.data?.map((org) => (
            <li key={org.id}>
              <button
                type="button"
                onClick={() => setSelectedOrgId(org.id)}
                className={`w-full text-left p-3 rounded border ${
                  selectedOrgId === org.id ? 'border-[#166534] bg-[#E8F5E9]' : 'border-gray-200'
                }`}
              >
                <span className="font-medium">{org.name}</span>
                <span className="text-xs text-gray-500 ml-2">({org.code})</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {selectedOrgId && (
        <section className="p-4 bg-white rounded-xl border border-green-100 space-y-2">
          <h2 className="text-lg font-semibold">Organization Members</h2>
          {membersQuery.isLoading && <p role="status">Loading members...</p>}
          <ul className="space-y-1 text-sm">
            {membersQuery.data?.map((m) => (
              <li key={m.id} className="flex justify-between p-2 rounded border border-gray-100">
                <span>{m.full_name} ({m.member_role})</span>
                <span>{m.is_active ? 'Active' : 'Inactive'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <MapView />
    </div>
  );
}
