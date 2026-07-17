const fs = require('fs');

const fixFile = (filepath) => {
  let data = fs.readFileSync(filepath, 'utf8');

  // Insert import if needed
  if (!data.includes('import { safeHex }')) {
    data = data.replace(
      'import { VARIABLES } from \'@/lib/variable-registry\';',
      "import { VARIABLES } from '@/lib/variable-registry';\nimport { safeHex } from '@/lib/utils';"
    );
  }

  // Replace type="color" value={...} with safeHex format
  data = data.replace(/<input([^>]*?)type="color"([^>]*?)value={([^>]+?)}/g, '<input$1type="color"$2value={safeHex($3)}');

  fs.writeFileSync(filepath, data);
  console.log('Fixed', filepath);
};

fixFile('c:/laragon/www/ecom_ai_raintech/resources/js/components/invoice-builder/PropertiesPanel.tsx');

const fixToolbar = (filepath) => {
  let data = fs.readFileSync(filepath, 'utf8');

  if (!data.includes('import { safeHex }')) {
    data = data.replace(
      "import { Editor } from '@tiptap/react';",
      "import { Editor } from '@tiptap/react';\nimport { safeHex } from '@/lib/utils';"
    );
  }

  data = data.replace(/<input([^>]*?)type="color"([^>]*?)value={([^>]+?)}/g, '<input$1type="color"$2value={safeHex($3)}');

  fs.writeFileSync(filepath, data);
  console.log('Fixed', filepath);
};

fixToolbar('c:/laragon/www/ecom_ai_raintech/resources/js/components/invoice-builder/RichTextToolbar.tsx');

