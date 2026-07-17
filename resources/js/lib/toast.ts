import { toast } from 'sonner';
import { AxiosError, AxiosResponse } from 'axios';

/**
 * Handle API response and show appropriate toast message
 */
export const handleApiResponse = (data: any) => {
    // Check for success response with message
    if (data.type === 'success' || data.success) {
        const message = data.message || 'Operation completed successfully';
        toast.success(message);
        return;
    }
    
    // Check for info response
    if (data.type === 'info') {
        const message = data.message || 'Information';
        toast.info(message);
        return;
    }
    
    // Check for warning response
    if (data.type === 'warning') {
        const message = data.message || 'Warning';
        toast.warning(message);
        return;
    }
    
    // Check for error/danger response
    if (data.type === 'error' || data.type === 'danger' || data.error) {
        const message = data.message || 'Operation failed';
        toast.error(message);
        return;
    }
    
    // Default success message
    toast.success(data.message || 'Operation completed successfully');
};

/**
 * Handle API error and show appropriate toast message
 */
export const handleApiError = (error: unknown) => {
    if (error instanceof AxiosError) {
        // Handle validation errors (422)
        if (error.response?.status === 422) {
            const errors = error.response.data.errors;
            if (errors) {
                // Show first validation error
                const firstError = Object.values(errors)[0];
                if (Array.isArray(firstError)) {
                    toast.error(firstError[0] as string);
                } else {
                    toast.error(firstError as string);
                }
            } else {
                toast.error(error.response.data.message || 'Validation failed');
            }
            return;
        }
        
        // Handle other HTTP errors
        if (error.response?.data?.message) {
            toast.error(error.response.data.message);
            return;
        }
        
        // Handle network errors
        if (error.message === 'Network Error') {
            toast.error('Network error. Please check your connection.');
            return;
        }
        
        // Handle timeout errors
        if (error.code === 'ECONNABORTED') {
            toast.error('Request timeout. Please try again.');
            return;
        }
        
        // Generic error message based on status code
        const status = error.response?.status;
        switch (status) {
            case 400:
                toast.error('Bad request. Please check your input.');
                break;
            case 401:
                toast.error('Unauthorized. Please log in again.');
                break;
            case 403:
                toast.error('Access forbidden.');
                break;
            case 404:
                toast.error('Resource not found.');
                break;
            case 500:
                toast.error('Server error. Please try again later.');
                break;
            default:
                toast.error(error.message || 'An error occurred');
        }
    } else {
        // Handle non-Axios errors
        toast.error('An unexpected error occurred');
        console.error('Unexpected error:', error);
    }
};
