# Admin Page Design Guidelines

This document outlines the standard design patterns and structure for all admin pages in the ecommerce application.

## Page Structure

### 1. Layout Wrapper

```tsx
<AppLayout breadcrumbs={getBreadcrumbs()}>
    <Head title="Page Title" />

    <div className="space-y-6">{/* Page content */}</div>
</AppLayout>
```

### 2. Page Title Section

```tsx
<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
    <div>
        <h1 className="text-3xl font-bold tracking-tight">Page Title</h1>
        <p className="text-muted-foreground mt-2">Page description</p>
    </div>
    <Button onClick={handleCreate}>
        <Plus className="mr-2 h-4 w-4" />
        Add Item
    </Button>
</div>
```

### 3. Stats Cards Section

```tsx
<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
    <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stat Title</CardTitle>
            <Icon className="text-muted-foreground h-4 w-4" />
        </CardHeader>
        <CardContent>
            <div className="text-2xl font-bold">{count}</div>
        </CardContent>
    </Card>
</div>
```

**Important:** Stats must be dynamically updated when items are created, edited, or deleted.

### 4. Data Table Component

#### Card Structure

```tsx
<Card>
    <CardHeader>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>All Items</CardTitle>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {/* Controls */}
            </div>
        </div>
    </CardHeader>
    <CardContent>
        <div className="rounded-md border">
            <Table>{/* Table content */}</Table>
        </div>
    </CardContent>
</Card>
```

#### Header Controls (in order)

1. **Search Input** - `sm:w-64` width

```tsx
<div className="relative w-full sm:w-64">
    <Search className="text-muted-foreground absolute left-2.5 top-2.5 h-4 w-4" />
    <Input
        placeholder="Search items..."
        value={search}
        onChange={(e) => handleSearch(e.target.value)}
        className="pl-8"
    />
</div>
```

2. **Per Page Selector** - `sm:w-[100px]` width

```tsx
<Select value={perPage.toString()} onValueChange={handlePerPageChange}>
    <SelectTrigger className="w-full sm:w-[100px]">
        <SelectValue />
    </SelectTrigger>
    <SelectContent>
        <SelectItem value="10">10</SelectItem>
        <SelectItem value="25">25</SelectItem>
        <SelectItem value="50">50</SelectItem>
        <SelectItem value="100">100</SelectItem>
    </SelectContent>
</Select>
```

3. **Refresh Button**

```tsx
<Button
    variant="outline"
    size="icon"
    onClick={handleRefresh}
    disabled={loading}
    title="Refresh items"
>
    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
</Button>
```

#### Table Structure

```tsx
<div className="rounded-md border">
    <Table>
        <TableHeader>
            <TableRow>
                <TableHead
                    className="hover:bg-muted/50 w-[80px] cursor-pointer select-none"
                    onClick={() => handleSort('id')}
                >
                    <div className="flex items-center gap-1">
                        ID
                        {sortBy === 'id' && (
                            <span className="text-xs">
                                {sortOrder === 'asc' ? '↑' : '↓'}
                            </span>
                        )}
                    </div>
                </TableHead>
                <TableHead className="w-[100px]">Image</TableHead>
                <TableHead
                    className="hover:bg-muted/50 cursor-pointer select-none"
                    onClick={() => handleSort('name')}
                >
                    {/* Sortable column */}
                </TableHead>
                <TableHead className="w-[70px]">Actions</TableHead>
            </TableRow>
        </TableHeader>
        <TableBody>{/* Table rows */}</TableBody>
    </Table>
</div>
```

#### Pagination Controls

```tsx
<div className="flex items-center justify-between px-2 py-4">
    <div className="text-muted-foreground text-sm">
        Showing {pagination.from} to {pagination.to} of {pagination.total} items
    </div>
    <div className="flex items-center gap-2">
        <Button
            variant="outline"
            size="icon"
            onClick={() => handlePageChange(1)}
            disabled={currentPage === 1}
        >
            <ChevronsLeft className="h-4 w-4" />
        </Button>
        <Button
            variant="outline"
            size="icon"
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
        >
            <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="text-sm">
            Page {currentPage} of {pagination.last_page}
        </div>
        <Button
            variant="outline"
            size="icon"
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === pagination.last_page}
        >
            <ChevronRight className="h-4 w-4" />
        </Button>
        <Button
            variant="outline"
            size="icon"
            onClick={() => handlePageChange(pagination.last_page)}
            disabled={currentPage === pagination.last_page}
        >
            <ChevronsRight className="h-4 w-4" />
        </Button>
    </div>
</div>
```

### 5. Form Dialog Component

#### Dialog Structure

```tsx
<Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
            <DialogTitle>{item ? 'Edit Item' : 'Add Item'}</DialogTitle>
            <DialogDescription>
                {item
                    ? 'Update the item details.'
                    : 'Fill in the details to create a new item.'}
            </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">{/* Form fields */}</div>

            <DialogFooter>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                >
                    Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                    {loading && (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {item ? 'Update' : 'Create'}
                </Button>
            </DialogFooter>
        </form>
    </DialogContent>
</Dialog>
```

#### Form Field Pattern

```tsx
<div className="grid gap-2">
    <Label htmlFor="fieldname">
        Field Label <span className="text-red-500">*</span>
    </Label>
    <Input
        id="fieldname"
        value={formData.fieldname}
        onChange={(e) => handleChange('fieldname', e.target.value)}
        placeholder="Enter value"
        disabled={loading}
    />
    {errors.fieldname && (
        <p className="text-sm text-red-500">{errors.fieldname}</p>
    )}
</div>
```

## State Management Pattern

### Page Component State

```tsx
const [formOpen, setFormOpen] = useState(false);
const [editingItem, setEditingItem] = useState<Item | null>(null);
const [itemList, setItemList] = useState<Item[]>(items.data);
const [totalCount, setTotalCount] = useState(stats.total);

// Sync state with prop changes (for pagination, search, etc.)
useEffect(() => {
    setItemList(items.data);
    setTotalCount(stats.total);
}, [items.data, stats.total]);
```

### CRUD Handlers

```tsx
const handleCreate = () => {
    setEditingItem(null);
    setFormOpen(true);
};

const handleEdit = (item: Item) => {
    setEditingItem(item);
    setFormOpen(true);
};

const handleSuccess = (item: Item, isNew: boolean) => {
    if (isNew) {
        setItemList((prev) => [item, ...prev]);
        setTotalCount((prev) => prev + 1);
    } else {
        setItemList((prev) => prev.map((i) => (i.id === item.id ? item : i)));
    }
    router.reload({ preserveScroll: true });
};

const handleDelete = (itemId: number) => {
    setItemList((prev) => prev.filter((i) => i.id !== itemId));
    setTotalCount((prev) => prev - 1);
    router.reload({ preserveScroll: true });
};
```

### Table Component State

```tsx
const [loading, setLoading] = useState(false);
const [search, setSearch] = useState('');
const [currentPage, setCurrentPage] = useState(pagination.current_page);
const [perPage, setPerPage] = useState(pagination.per_page);
const [sortBy, setSortBy] = useState('id');
const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
const [deleteId, setDeleteId] = useState<number | null>(null);
const [deleting, setDeleting] = useState(false);

// Sync state with pagination changes
useEffect(() => {
    setCurrentPage(pagination.current_page);
    setPerPage(pagination.per_page);
}, [pagination.current_page, pagination.per_page]);
```

### Form Dialog State

```tsx
const [formData, setFormData] = useState({
    field1: item?.field1 || '',
    field2: item?.field2 || '',
});
const [loading, setLoading] = useState(false);
const [errors, setErrors] = useState<Record<string, string>>({});

// Update form data when item changes
useEffect(() => {
    if (item) {
        setFormData({
            field1: item.field1,
            field2: item.field2,
        });
    } else {
        setFormData({
            field1: '',
            field2: '',
        });
    }
    setErrors({});
}, [item, open]);
```

## AJAX Pattern

### API Routes (Laravel)

```php
// List with pagination, search, sort
Route::get('items', function () {
    $query = DB::table('items');

    // Search
    if (request('search')) {
        $query->where('name', 'like', '%' . request('search') . '%');
    }

    // Sort
    $sortColumn = request('sort', 'id');
    $sortOrder = request('order', 'desc');
    $query->orderBy($sortColumn, $sortOrder);

    // Paginate
    $items = $query->paginate(request('per_page', 10));

    return Inertia::render('Admin/Items/Index', [
        'items' => $items,
        'stats' => [
            'total' => DB::table('items')->count(),
        ],
    ]);
});

// Create (AJAX)
Route::post('items', function () {
    $validated = request()->validate([
        'name' => 'required|string|max:255',
    ]);

    $id = DB::table('items')->insertGetId($validated);
    $item = DB::table('items')->where('id', $id)->first();

    return response()->json([
        'type' => 'success',
        'message' => 'Item created successfully',
        'data' => $item,
    ]);
});

// Update (AJAX)
Route::put('items/{id}', function ($id) {
    $validated = request()->validate([
        'name' => 'required|string|max:255',
    ]);

    DB::table('items')->where('id', $id)->update($validated);
    $item = DB::table('items')->where('id', $id)->first();

    return response()->json([
        'type' => 'success',
        'message' => 'Item updated successfully',
        'data' => $item,
    ]);
});

// Delete (AJAX)
Route::delete('items/{id}', function ($id) {
    DB::table('items')->where('id', $id)->delete();

    return response()->json([
        'type' => 'success',
        'message' => 'Item deleted successfully',
    ]);
});
```

### Form Submission (React)

```tsx
const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});

    try {
        const response = item
            ? await axios.put(`/admin/items/${item.id}`, formData)
            : await axios.post('/admin/items', formData);

        if (response.data.type === 'success') {
            onSuccess(response.data.data, !item);
            onOpenChange(false);
            setFormData({ field1: '', field2: '' });
        }
    } catch (error: any) {
        if (error.response?.data?.errors) {
            setErrors(error.response.data.errors);
        } else {
            setErrors({
                general: error.response?.data?.message || 'An error occurred',
            });
        }
    } finally {
        setLoading(false);
    }
};
```

### Delete Handler (React)

```tsx
const handleDelete = async () => {
    if (!deleteId) return;

    setDeleting(true);
    try {
        const response = await axios.delete(`/admin/items/${deleteId}`);
        if (response.data.type === 'success') {
            const id = deleteId;
            setDeleteId(null);
            onDelete?.(id);
            onRefresh?.();
        }
    } catch (error) {
        console.error('Delete failed:', error);
    } finally {
        setDeleting(false);
    }
};
```

## Key Principles

### 1. No Page Reloads

- All CRUD operations use AJAX with JSON responses
- Use `router.reload({ preserveScroll: true })` only to refresh data
- Never use `router.get()` or `router.post()` for form submissions

### 2. Dynamic UI Updates

- Update local state immediately for optimistic UI
- Sync state with server data using `useEffect`
- Show loading states during async operations

### 3. Consistent Styling

- Cards: No shadows, clean borders
- Spacing: `space-y-6` between sections
- Responsive: Mobile-first with `sm:` breakpoints
- Colors: Use theme variables (muted-foreground, etc.)

### 4. User Feedback

- Loading spinners on buttons and tables
- Error messages per field (red text below inputs)
- Success messages in JSON responses
- Confirmation dialogs for destructive actions (AlertDialog)

### 5. Table Features

- Sortable columns (click headers)
- Search functionality
- Pagination with controls
- Per-page selector (10, 25, 50, 100)
- Refresh button

### 6. Form Validation

- Required fields marked with red asterisk
- Client-side validation before submit
- Server-side validation errors displayed per field
- General errors shown at top of form

## Component File Structure

```
resources/js/
├── components/admin/
│   └── [feature]/
│       ├── [Feature]Table.tsx          # Data table component
│       └── [Feature]FormDialog.tsx     # Create/Edit modal
├── pages/Admin/
│   └── [Feature]/
│       ├── Index.tsx                   # Main list page
│       └── [Subfeature]/
│           └── Index.tsx               # Nested feature page
└── types/
    └── index.ts                        # TypeScript interfaces
```

## Reference Implementation

See the following files for complete examples:

- **Categories Page**: `resources/js/pages/Admin/Categories/Index.tsx`
- **Categories Table**: `resources/js/components/admin/categories/CategoriesTable.tsx`
- **Categories Form**: `resources/js/components/admin/categories/CategoryFormDialog.tsx`
- **Subcategories Page**: `resources/js/pages/Admin/Categories/Subcategories/Index.tsx`
- **Subcategories Table**: `resources/js/components/admin/categories/SubcategoriesTable.tsx`
- **Subcategories Form**: `resources/js/components/admin/categories/SubcategoryFormDialog.tsx`
- **Routes**: `routes/admin.php`

These files demonstrate the complete pattern and should be used as templates for new admin pages.
