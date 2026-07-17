import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import type { PageConfig } from '@/types/invoice-builder';

/**
 * Export a rendered invoice DOM element to a PDF blob.
 * The element should be fully rendered with all variables resolved.
 */
export async function exportToPDF(
  element: HTMLElement,
  pageConfig: PageConfig,
  filename: string = 'invoice.pdf'
): Promise<void> {
  // Capture the element as a high-res canvas
  const canvas = await html2canvas(element, {
    scale: 3, // 3x for high quality
    useCORS: true,
    allowTaint: true,
    backgroundColor: '#ffffff',
    logging: false,
  });

  const imgData = canvas.toDataURL('image/png');
  const imgWidth = pageConfig.width; // mm
  const imgHeight = (canvas.height / canvas.width) * imgWidth; // maintain aspect

  // Create PDF with correct orientation
  const isThermal = pageConfig.width <= 100;
  const finalPdfHeight = isThermal ? imgHeight : Math.max(pageConfig.height, imgHeight);
  const orientation = pageConfig.width > finalPdfHeight ? 'l' : 'p';
  
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [pageConfig.width, finalPdfHeight],
  });

  pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
  pdf.save(filename);
}

/**
 * Print the rendered element directly via browser print dialog.
 */
export function printElement(element: HTMLElement) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
    .map(el => el.outerHTML)
    .join('\n');

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      ${styles}
      <style>
        @page { margin: 0; }
        body { 
          margin: 0; 
          padding: 0; 
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .print-container { width: 100%; position: relative; }
      </style>
    </head>
    <body style="background-color: white;">
      <div class="print-container" style="${element.getAttribute('style') || ''}">${element.innerHTML}</div>
      <script>
        setTimeout(() => { window.print(); window.close(); }, 500);
      </script>
    </body>
    </html>
  `);
  printWindow.document.close();
}
