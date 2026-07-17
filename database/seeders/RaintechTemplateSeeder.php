<?php

namespace Database\Seeders;

use App\Models\BillTemplate;
use Illuminate\Database\Seeder;

class RaintechTemplateSeeder extends Seeder
{
    public function run()
    {
        $elementsJson = <<<'JSON'
        [
  {
    "id": "borderBox",
    "type": "shape",
    "shapeKind": "rectangle",
    "x": 10, "y": 10, "width": 480, "height": 730,
    "zIndex": 1,
    "style": { "borderWidth": 3, "borderColor": "#000000", "backgroundColor": "transparent", "borderRadius": 20 }
  },
  {
    "id": "gstText",
    "type": "text",
    "x": 25, "y": 25, "width": 250, "height": 20,
    "zIndex": 2,
    "content": "<b>GSTIN : [store_gst]</b>",
    "style": { "fontSize": 14, "textAlign": "left", "color": "#000000" }
  },
  {
    "id": "phoneText",
    "type": "text",
    "x": 240, "y": 25, "width": 230, "height": 20,
    "zIndex": 2,
    "content": "<b>[store_phone]</b>",
    "style": { "fontSize": 15, "textAlign": "right", "color": "#000000" }
  },
  {
    "id": "storeName",
    "type": "text",
    "x": 20, "y": 55, "width": 460, "height": 35,
    "zIndex": 2,
    "content": "<b>[store_name]</b>",
    "style": { "fontSize": 30, "textAlign": "center", "color": "#ff0000" }
  },
  {
    "id": "addressTxt",
    "type": "text",
    "x": 20, "y": 100, "width": 460, "height": 40,
    "zIndex": 2,
    "content": "<b>[store_address]</b>",
    "style": { "fontSize": 13, "textAlign": "center", "lineHeight": 1.4 }
  },
  {
    "id": "billBox",
    "type": "shape",
    "shapeKind": "rectangle",
    "x": 15, "y": 155, "width": 470, "height": 25,
    "zIndex": 2,
    "style": { "backgroundColor": "#000000" }
  },
  {
    "id": "billLbl",
    "type": "text",
    "x": 15, "y": 159, "width": 470, "height": 20,
    "zIndex": 3,
    "content": "<b>BILL</b>",
    "style": { "fontSize": 15, "textAlign": "center", "color": "#ffffff" }
  },
  {
    "id": "billNoLbl",
    "type": "text",
    "x": 20, "y": 195, "width": 250, "height": 20,
    "zIndex": 2,
    "content": "<b><span style='color: #a80000'>Bill No :</span> <span style='margin-left:10px'>[order_no]</span></b>",
    "style": { "fontSize": 13, "textAlign": "left" }
  },
  {
    "id": "custLbl",
    "type": "text",
    "x": 20, "y": 225, "width": 250, "height": 60,
    "zIndex": 2,
    "content": "<b><span style='color: #a80000'>Customer Name :</span> <span style='margin-left:10px'>[customer_name]<br>[customer_phone]</span></b>",
    "style": { "fontSize": 13, "textAlign": "left", "lineHeight": 1.5 }
  },
  {
    "id": "dateLbl",
    "type": "text",
    "x": 280, "y": 195, "width": 200, "height": 50,
    "zIndex": 2,
    "content": "<b><span style='color: #a80000'>Date :</span> <span style='margin-left:10px'>[order_date]</span><br><span style='color: #a80000'>Time :</span> <span style='margin-left:10px'>[order_time]</span></b>",
    "style": { "fontSize": 13, "textAlign": "left", "lineHeight": 1.5 }
  },
  {
    "id": "hLine1",
    "type": "divider",
    "x": 10, "y": 145, "width": 480, "height": 2,
    "zIndex": 1,
    "style": { "borderWidth": 2, "borderColor": "#000000" }
  },
  {
    "id": "hLine3",
    "type": "divider",
    "x": 10, "y": 290, "width": 480, "height": 2,
    "zIndex": 1,
    "style": { "borderWidth": 3, "borderColor": "#000000" }
  },
  {
    "id": "dynTable",
    "type": "dynamic-table",
    "x": 10, "y": 293, "width": 480, "height": 120,
    "zIndex": 2,
    "style": { "fontSize": 13 },
    "dynamicTableConfig": {
        "variant": "standard",
        "showSerialNumbers": true,
        "showHeader": true,
        "showTotals": false,
        "headerStyle": { "color": "#df0000", "fontSize": 14 },
        "columns": [
            { "id": "bc1", "header": "Product", "field": "item_name", "width": 180 },
            { "id": "bc2", "header": "Qty", "field": "item_quantity", "width": 60, "align": "center" },
            { "id": "bc3", "header": "Rate", "field": "item_price", "width": 80, "align": "center" },
            { "id": "bc4", "header": "Amount", "field": "item_total", "width": 100, "align": "right" }
        ]
    }
  },
  {
    "id": "vertLine",
    "type": "shape",
    "shapeKind": "rectangle",
    "x": 280, "y": 420, "width": 2, "height": 135,
    "zIndex": 1,
    "style": { "backgroundColor": "#000000", "borderColor": "#000000", "borderWidth": 1 }
  },
  {
    "id": "hLineTable1",
    "type": "shape",
    "shapeKind": "line",
    "x": 10, "y": 420, "width": 480, "height": 2,
    "zIndex": 1,
    "style": { "borderWidth": 2, "borderColor": "#000000" }
  },
  {
    "id": "hLineTable2",
    "type": "shape",
    "shapeKind": "line",
    "x": 280, "y": 455, "width": 210, "height": 2,
    "zIndex": 1,
    "style": { "borderWidth": 1, "borderColor": "#000000" }
  },
  {
    "id": "hLineTable3",
    "type": "shape",
    "shapeKind": "line",
    "x": 280, "y": 490, "width": 210, "height": 2,
    "zIndex": 1,
    "style": { "borderWidth": 1, "borderColor": "#000000" }
  },
  {
    "id": "hLineTable4",
    "type": "shape",
    "shapeKind": "line",
    "x": 280, "y": 525, "width": 210, "height": 2,
    "zIndex": 1,
    "style": { "borderWidth": 2, "borderColor": "#ff0000" }
  },
  {
    "id": "hLineTable5",
    "type": "shape",
    "shapeKind": "line",
    "x": 10, "y": 555, "width": 480, "height": 2,
    "zIndex": 1,
    "style": { "borderWidth": 2, "borderColor": "#000000" }
  },
  {
    "id": "totalsStaticText",
    "type": "text",
    "x": 290, "y": 430, "width": 110, "height": 120,
    "zIndex": 2,
    "content": "<b><span style='color: #e30000'>Total :</span><br><br><span style='color: #e30000'>Bill Discount :</span><br><br><span style='color: #e30000'>Round Off :</span><br><br><span style='color: #e30000'>Net Total  :</span></b>",
    "style": { "fontSize": 13, "textAlign": "left", "lineHeight": 1.7 }
  },
  {
    "id": "totalsStaticVals",
    "type": "text",
    "x": 390, "y": 430, "width": 90, "height": 120,
    "zIndex": 2,
    "content": "<b>[subtotal]<br><br>[discount_amount]<br><br>0.00<br><br><span style='font-size: 16px'>[total_amount]</span></b>",
    "style": { "fontSize": 13, "textAlign": "right", "lineHeight": 1.7 }
  },
  {
    "id": "youSaved",
    "type": "text",
    "x": 40, "y": 450, "width": 200, "height": 70,
    "zIndex": 2,
    "content": "<b><span style='color: #007a00; font-size: 18px'>YOU SAVED</span><br><br><span style='color: #007a00; font-size: 18px'>[discount_amount]</span></b>",
    "style": { "fontSize": 18, "textAlign": "center", "lineHeight": 1.1 }
  },
  {
    "id": "amtWords",
    "type": "text",
    "x": 15, "y": 565, "width": 470, "height": 20,
    "zIndex": 2,
    "content": "<b><span style='color: #a80000'>Amount in words : </span> [total_amount] ONLY</b>",
    "style": { "fontSize": 13, "textAlign": "left" }
  },
  {
    "id": "hLine6",
    "type": "divider",
    "x": 10, "y": 595, "width": 480, "height": 2,
    "zIndex": 1,
    "style": { "borderWidth": 2, "borderColor": "#000000" }
  },
  {
    "id": "tcLabel",
    "type": "text",
    "x": 15, "y": 605, "width": 470, "height": 20,
    "zIndex": 2,
    "content": "<b><span style='color: #700000'>Terms &amp; Conditions</span></b>",
    "style": { "fontSize": 12, "textAlign": "left" }
  },
  {
    "id": "barcode",
    "type": "barcode",
    "x": 120, "y": 640, "width": 260, "height": 50,
    "zIndex": 2,
    "content": "[order_no]"
  },
  {
    "id": "thankyou",
    "type": "text",
    "x": 15, "y": 700, "width": 470, "height": 20,
    "zIndex": 2,
    "content": "<b><i>Thank You... Visit Again !</i></b>",
    "style": { "fontSize": 16, "textAlign": "center", "color": "#0000a8" }
  }
]
JSON;

        $elements = json_decode($elementsJson, true);

        BillTemplate::create([
            'name' => 'Raintech Super Template',
            'page' => ['width' => 500, 'height' => 750, 'backgroundColor' => '#ffffff'],
            'elements' => $elements,
            'default_for' => null
        ]);
    }
}
