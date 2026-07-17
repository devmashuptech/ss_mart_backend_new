# Product Multi-Image System

## Overview

The product management system now supports multiple images per product. This allows you to upload several product photos and manage them individually.

## Database Structure

### `product_images` Table

Created via migration: `2026_01_27_170110_create_product_images_table.php`

**Columns:**

- `id` - Primary key
- `product_id` - Foreign key to `product.id` (cascade delete)
- `image_path` - Path to the image file (e.g., `/products/filename.jpg`)
- `sort_order` - Integer for ordering images (0-based index)
- `is_primary` - Boolean flag for the main/primary image
- `created_at` - Timestamp
- `updated_at` - Timestamp

**Indexes:**

- Primary key on `id`
- Foreign key on `product_id` with cascade delete
- Index on `product_id` for performance

## Backend API Routes

### 1. Create Product (POST `/admin/products`)

**Accepts:**

- `images[]` - Array of image files (required, minimum 1)
- All other product fields

**Behavior:**

- Validates all images (max 2MB each)
- Uploads all images to `public/products/` directory
- Stores all images in `product_images` table
- Sets first image as primary (`is_primary = true`)
- Also stores first image in `product.pimg` for backward compatibility
- Assigns `sort_order` based on upload sequence (0, 1, 2, ...)

### 2. Update Product (PUT `/admin/products/{id}`)

**Accepts:**

- `images[]` - Array of NEW image files (optional)
- `deleted_images[]` - Array of image IDs to delete (optional)
- All other product fields

**Behavior:**

- **Adding Images:** New images are appended to existing ones with incremented `sort_order`
- **Deleting Images:** Removes files from disk and database records
- Updates `product.pimg` if new images are uploaded
- Maintains existing images that aren't in `deleted_images[]`

### 3. Delete Product (DELETE `/admin/products/{id}`)

**Behavior:**

- Fetches all images for the product from `product_images`
- Deletes all image files from `public/products/` directory
- Deletes all `product_images` records (cascade delete)
- Deletes the product record

### 4. Get Product Images (GET `/admin/products/{id}/images`)

**Returns:**

- JSON array of all images for a product
- Ordered by `sort_order` ascending
- Includes: `id`, `product_id`, `image_path`, `sort_order`, `is_primary`, timestamps

## Frontend Implementation

### ProductFormDialog Component

**Features:**

- **Multiple File Selection:** Input accepts `multiple` attribute
- **Image Gallery Preview:** Shows both existing and new images
- **Delete Individual Images:** Each image has a delete button (X)
- **Primary Badge:** Shows "Primary" badge on the main image
- **Separate Sections:**
    - "Existing Images" - Images already in database
    - "New Images" - Images selected but not yet uploaded

**State Management:**

```typescript
const [imageFiles, setImageFiles] = useState<File[]>([]); // New files to upload
const [imagePreviews, setImagePreviews] = useState<string[]>([]); // Preview URLs for new files
const [existingImages, setExistingImages] = useState<any[]>([]); // Images from database
const [deletedImageIds, setDeletedImageIds] = useState<number[]>([]); // IDs marked for deletion
```

**Image Upload Flow:**

1. User selects multiple files via file input
2. Files are added to `imageFiles[]` array
3. Preview URLs are generated and added to `imagePreviews[]`
4. User can remove new images before submitting (removes from arrays)

**Image Delete Flow (Edit Mode):**

1. Component loads existing images via `GET /admin/products/{id}/images`
2. Images populate `existingImages[]` state
3. User clicks delete button on an image
4. Image ID is added to `deletedImageIds[]`
5. Image is removed from `existingImages[]` (UI update)
6. On form submit, `deleted_images[]` is sent to backend

**Form Submission:**

```typescript
// Create FormData
const data = new FormData();

// Append all new image files
imageFiles.forEach((file) => {
    data.append('images[]', file);
});

// Append deleted image IDs (edit mode only)
if (product) {
    deletedImageIds.forEach((id) => {
        data.append('deleted_images[]', id.toString());
    });
}

// Submit via axios POST/PUT
```

## File Storage

- **Directory:** `public/products/`
- **Naming Convention:** `{timestamp}_{unique_id}.{extension}`
- **Example:** `1738012345_6789abc.jpg`
- **Access:** Images are publicly accessible via `/products/filename.jpg`

## Backward Compatibility

- `product.pimg` field still exists and is maintained
- Always set to the first uploaded image
- Legacy code using `product.pimg` will continue to work
- New code should use `product_images` table for full gallery

## Usage Examples

### Creating a Product with Multiple Images

1. Navigate to Admin > Products
2. Click "Add Product" button
3. Fill in product details
4. Click "Choose Files" and select multiple images
5. Preview shows all selected images
6. Click "Save Product"
7. All images are uploaded and stored

### Editing Product Images

1. Click "Edit" on a product
2. Existing images appear in "Existing Images" section
3. To delete: Click X button on unwanted images
4. To add: Select new images via file input
5. New images appear in "New Images" section
6. Click "Update Product"
7. Deleted images are removed, new images are added

### Viewing Product Images

- Table view shows the primary image thumbnail
- Full gallery available in edit mode
- Customer-facing pages can query all images via the API endpoint

## Future Enhancements (Optional)

- Drag-and-drop reordering to change `sort_order`
- Set any image as primary (update `is_primary` flag)
- Image cropping/editing before upload
- Lazy loading for image galleries
- Image zoom/lightbox on click
