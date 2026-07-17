/**
 * Template API — replaces localStorage CRUD from Invoice Canvas Pro
 * with Axios calls to the Laravel InvoiceTemplate API.
 */

import axios from 'axios';
import type { InvoiceTemplate } from '@/types/invoice-builder';

const BASE = '/admin/bill-templates-api';

/** Fetch all saved templates */
export async function loadTemplates(): Promise<InvoiceTemplate[]> {
    const { data } = await axios.get(BASE);
    return data.map(normalize);
}

/** Save a new template */
export async function saveTemplate(template: InvoiceTemplate): Promise<InvoiceTemplate> {
    const { data } = await axios.post(BASE, {
        name: template.name,
        page: template.page,
        elements: template.elements,
    });
    return normalize(data);
}

/** Update an existing template */
export async function updateTemplate(template: InvoiceTemplate): Promise<InvoiceTemplate> {
    const { data } = await axios.put(`${BASE}/${template.id}`, {
        name: template.name,
        page: template.page,
        elements: template.elements,
    });
    return normalize(data);
}

/** Save or update — create if no numeric id, else update */
export async function saveOrUpdateTemplate(template: InvoiceTemplate): Promise<InvoiceTemplate> {
    // If the id is numeric (comes from DB), update; otherwise create
    if (typeof template.id === 'number' || /^\d+$/.test(String(template.id))) {
        return updateTemplate(template);
    }
    return saveTemplate(template);
}

/** Delete a template */
export async function deleteTemplate(id: string | number): Promise<void> {
    await axios.delete(`${BASE}/${id}`);
}

/** Duplicate a template */
export async function duplicateTemplate(template: InvoiceTemplate): Promise<InvoiceTemplate> {
    return saveTemplate({
        ...template,
        id: crypto.randomUUID(),
        name: `${template.name} (Copy)`,
        createdAt: Date.now(),
        updatedAt: Date.now(),
    });
}

/** Generate template elements structurally from an image via AI */
export async function generateTemplateFromAI(imageFile: File): Promise<{ elements: any[], page: { width: number, height: number } }> {
    const formData = new FormData();
    formData.append('image', imageFile);

    const { data } = await axios.post(`${BASE}/ai-generate`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000 // 60s timeout for vision processing
    });
    
    return data;
}

/** Set a template as default for a specific size */
export async function setDefaultTemplate(id: string | number, type: 'A4' | '80mm' | '58mm'): Promise<void> {
    await axios.post(`${BASE}/${id}/set-default`, { type });
}

/** Fetch all default templates mapping */
export async function getDefaultTemplates(): Promise<Record<string, InvoiceTemplate>> {
    try {
        const { data } = await axios.get(`${BASE}/defaults`);
        const result: Record<string, InvoiceTemplate> = {};
        for (const [key, record] of Object.entries(data)) {
            result[key] = normalize(record);
        }
        return result;
    } catch (_) {
        return {};
    }
}

/** Normalize DB record → InvoiceTemplate shape */
function normalize(record: any): InvoiceTemplate & { default_for?: string | null } {
    return {
        id: String(record.id),
        name: record.name,
        page: typeof record.page === 'string' ? JSON.parse(record.page) : record.page,
        elements: typeof record.elements === 'string' ? JSON.parse(record.elements) : record.elements,
        createdAt: record.created_at ? new Date(record.created_at).getTime() : Date.now(),
        updatedAt: record.updated_at ? new Date(record.updated_at).getTime() : Date.now(),
        default_for: record.default_for || null,
    };
}
