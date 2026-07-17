import { router } from '@inertiajs/react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Heart } from 'lucide-react';

interface Props {
    open: boolean;
    onClose: () => void;
}

export default function LoginPromptModal({ open, onClose }: Props) {
    const handleLogin = () => {
        onClose();
        router.visit('/login', {
            data: { intended: window.location.href },
        });
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-sm text-center">
                <DialogHeader>
                    <div className="flex justify-center mb-2">
                        <div className="p-3 bg-red-50 rounded-full">
                            <Heart className="h-6 w-6 text-destructive" />
                        </div>
                    </div>
                    <DialogTitle>Save to Wishlist</DialogTitle>
                </DialogHeader>
                <p className="text-sm text-muted-foreground">
                    Please log in to save items to your wishlist and access them across all your devices.
                </p>
                <DialogFooter className="flex-col sm:flex-row gap-2 mt-2">
                    <DialogClose asChild>
                        <Button variant="outline" className="w-full">Not Now</Button>
                    </DialogClose>
                    <Button onClick={handleLogin} className="w-full">
                        Log In
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
