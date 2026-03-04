import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Mail, Lock, Eye, EyeOff, ChefHat, ArrowRight,
    Building2, Store, Shield
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useRestaurantAuth } from '@/contexts/RestaurantAuthContext';
import { toast } from 'sonner';
import LoginGif from '@/assets/LoginGift.gif';

const RestaurantLoginPage = () => {
    const navigate = useNavigate();
    const { login } = useRestaurantAuth();

    const [showPassword, setShowPassword] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [rememberMe, setRememberMe] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!email || !password) {
            setError('Por favor ingresa tu email y contraseña');
            return;
        }

        setIsLoading(true);

        try {
            const success = await login(email, password);
            if (success) {
                toast.success('¡Bienvenido de vuelta!');
                navigate('/admin/dashboard');
            } else {
                setError('Credenciales inválidas. Por favor intenta de nuevo.');
                toast.error('Error al iniciar sesión');
            }
        } catch (err: any) {
            setError(err.message || 'Ocurrió un error inesperado');
            toast.error('Error de conexión');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div
            className="min-h-screen grid lg:grid-cols-2"
            style={{
                backgroundColor: 'var(--deep-black, #070707)',
                color: 'var(--contrast-text, #FFFFFF)',
                // Inyectamos las variables para usarlas en hijos si fuese necesario
                ['--deep-black' as any]: '#070707',
                ['--contrast-text' as any]: '#FFFFFF',
                ['--panel-background' as any]: '#1A1A1A',
                ['--sub-text' as any]: '#BDBDBD',
            }}
        >
            {/* Left Side - Image/GIF Adjusted */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="hidden lg:block relative w-full h-full p-4 lg:p-8"
            >
                <div className="relative w-full h-full overflow-hidden rounded-[2.5rem] shadow-2xl" style={{ border: '1px solid rgba(255,255,255,0.05)' }}>
                    <img
                        src={LoginGif}
                        alt="Copa de vino sirviéndose"
                        className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end p-12">
                        <div className="text-white">
                            <h1 className="text-4xl font-display font-bold mb-3">Mesa Feliz</h1>
                            <p className="text-white/80 text-lg max-w-md">Gestiona tu restaurante de manera inteligente y sin complicaciones.</p>
                        </div>
                    </div>
                </div>
            </motion.div>

            {/* Right Side - Login Form */}
            <div className="flex items-center justify-center p-4 lg:p-8">
                <motion.div
                    initial={{ opacity: 0, x: 50 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2, duration: 0.7, ease: "easeOut" }}
                    className="w-full max-w-md rounded-[2rem] p-8 lg:p-10 shadow-2xl flex flex-col justify-center"
                    style={{ backgroundColor: 'var(--panel-background, #1A1A1A)', border: '1px solid rgba(255,255,255,0.05)' }}
                >
                    {/* Mobile Logo */}
                    <div className="lg:hidden text-center mb-8">
                        <Link to="/" className="inline-flex items-center gap-3">
                            <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center">
                                <ChefHat className="w-6 h-6 text-primary-foreground" />
                            </div>
                            <div className="text-left">
                                <h1 className="text-xl font-display font-bold">Mesa Feliz</h1>
                                <p className="text-xs text-muted-foreground">Panel de Administración</p>
                            </div>
                        </Link>
                    </div>

                    <Tabs defaultValue="login" className="space-y-6">
                        <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="login">Iniciar Sesión</TabsTrigger>
                            <TabsTrigger value="register">Registro</TabsTrigger>
                        </TabsList>

                        {/* Login Tab */}
                        <TabsContent value="login">
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.4 }}
                                className="text-center mb-8 mt-4"
                            >
                                <h2 className="text-3xl font-display font-bold mb-2 tracking-tight">Bienvenido de vuelta</h2>
                                <p style={{ color: 'var(--sub-text)' }}>Ingresa tus credenciales para continuar</p>
                            </motion.div>

                            <form onSubmit={handleLogin} className="space-y-6">
                                {error && (
                                    <div className="p-4 rounded-lg bg-destructive/10 text-destructive text-sm">
                                        {error}
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <Label htmlFor="email" style={{ color: 'var(--sub-text)' }}>Correo electrónico</Label>
                                    <div className="relative">
                                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5" style={{ color: 'var(--sub-text)' }} />
                                        <Input
                                            id="email"
                                            type="email"
                                            placeholder="tu@restaurante.com"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            className="pl-10 border-white/10 focus-visible:ring-1 focus-visible:ring-offset-0 bg-transparent text-white"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex justify-between items-center">
                                        <Label htmlFor="password" style={{ color: 'var(--sub-text)' }}>Contraseña</Label>
                                        <Link to="/admin/recuperar" className="text-sm text-primary hover:underline">
                                            ¿Olvidaste tu contraseña?
                                        </Link>
                                    </div>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5" style={{ color: 'var(--sub-text)' }} />
                                        <Input
                                            id="password"
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="••••••••"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            className="pl-10 pr-10 border-white/10 focus-visible:ring-1 focus-visible:ring-offset-0 bg-transparent text-white"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 hover:text-white transition-colors"
                                            style={{ color: 'var(--sub-text)' }}
                                        >
                                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                        </button>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 pt-2">
                                    <Checkbox
                                        id="remember"
                                        checked={rememberMe}
                                        onCheckedChange={(checked) => setRememberMe(checked as boolean)}
                                        className="border-white/20 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
                                    />
                                    <Label htmlFor="remember" className="text-sm font-normal cursor-pointer" style={{ color: 'var(--sub-text)' }}>
                                        Recordarme en este dispositivo
                                    </Label>
                                </div>

                                <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                                    <Button
                                        type="submit"
                                        className="w-full gap-2 hover:opacity-90 transition-opacity"
                                        size="lg"
                                        disabled={isLoading}
                                    >
                                        {isLoading ? (
                                            <>
                                                <div className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                                                Iniciando sesión...
                                            </>
                                        ) : (
                                            <>
                                                Iniciar Sesión
                                                <ArrowRight className="w-5 h-5" />
                                            </>
                                        )}
                                    </Button>
                                </motion.div>
                            </form>
                        </TabsContent>

                        {/* Register Tab */}
                        <TabsContent value="register">
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.4 }}
                                className="text-center py-8 space-y-6"
                            >
                                <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto bg-primary/10">
                                    <ChefHat className="w-8 h-8 text-primary" />
                                </div>
                                <div>
                                    <h2 className="text-2xl font-display font-bold mb-2 text-white">Registra tu restaurante</h2>
                                    <p style={{ color: 'var(--sub-text)' }} className="mb-6">
                                        Comienza a recibir reservas en minutos. Te redirigiremos al formulario completo de registro.
                                    </p>
                                </div>

                                <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                                    <Link to="/registro-restaurante" className="block">
                                        <Button className="w-full gap-2 hover:opacity-90 transition-opacity" size="lg">
                                            Ir al formulario de registro
                                            <ArrowRight className="w-5 h-5" />
                                        </Button>
                                    </Link>
                                </motion.div>

                                <p className="text-xs" style={{ color: 'var(--sub-text)' }}>
                                    Al registrarte aceptas los <Link to="/terminos" className="text-primary hover:underline">términos de servicio</Link> y la <Link to="/privacidad" className="text-primary hover:underline">política de privacidad</Link>.
                                </p>
                            </motion.div>
                        </TabsContent>
                    </Tabs>

                    {/* Footer */}
                    <div className="mt-8 pt-6 border-t border-white/10 text-center">
                        <p style={{ color: 'var(--sub-text)' }} className="text-sm">
                            ¿Eres cliente? <Link to="/" className="text-primary hover:underline transition-colors">Volver al sitio principal</Link>
                        </p>
                    </div>
                </motion.div>
            </div>
        </div>
    );
};

export default RestaurantLoginPage;
