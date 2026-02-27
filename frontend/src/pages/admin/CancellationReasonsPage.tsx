import React, { useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import { useRestaurantAuth, withRestaurantAuth } from '@/contexts/RestaurantAuthContext';
import { useRestaurantReservations } from '@/hooks/useData';
import { AlertCircle, Calendar, Clock, Search, UserX } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

const CancellationReasonsPage = () => {
    const { restaurant } = useRestaurantAuth();
    const [searchQuery, setSearchQuery] = useState('');

    // Fetch only cancelled reservations
    const {
        data: reservations = [],
        isLoading,
        error
    } = useRestaurantReservations(restaurant?.id, { status: 'cancelled' as any });

    const filteredReservations = reservations.filter(res => {
        const name = res.customerName || '';
        const reason = res.cancellationReason || '';
        const matchesSearch = name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            reason.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesSearch;
    });

    return (
        <AdminLayout>
            <div className="space-y-6 max-w-6xl mx-auto">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-display font-bold">Motivos de Cancelación</h1>
                        <p className="text-muted-foreground">Registro de reservas canceladas y sus motivos.</p>
                    </div>
                </div>

                {/* Filters */}
                <div className="bg-card p-4 rounded-xl border border-border/50 shadow-sm flex flex-col sm:flex-row gap-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                            placeholder="Buscar por cliente o motivo..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 bg-background"
                        />
                    </div>
                </div>

                {/* Content */}
                <Card>
                    <CardContent className="p-0">
                        {isLoading ? (
                            <div className="py-20 text-center">
                                <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
                                <p className="text-muted-foreground">Cargando registros...</p>
                            </div>
                        ) : error ? (
                            <div className="py-20 text-center text-rose-500">
                                <AlertCircle className="w-12 h-12 mx-auto mb-4 opacity-50" />
                                <p>Error al cargar las cancelaciones.</p>
                            </div>
                        ) : filteredReservations.length === 0 ? (
                            <div className="py-20 text-center flex flex-col items-center justify-center">
                                <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center mb-4">
                                    <UserX className="w-8 h-8 text-muted-foreground" />
                                </div>
                                <h3 className="text-lg font-bold">No hay cancelaciones</h3>
                                <p className="text-muted-foreground max-w-sm mt-2">
                                    {searchQuery ? 'No se encontraron resultados para tu búsqueda.' : 'No se han registrado reservas canceladas recientemente.'}
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto rounded-xl">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-muted/50 hover:bg-muted/50">
                                            <TableHead className="font-semibold">Cliente</TableHead>
                                            <TableHead className="font-semibold">Fecha y Hora</TableHead>
                                            <TableHead className="font-semibold">Cancelado el</TableHead>
                                            <TableHead className="font-semibold">Motivo</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredReservations.map(res => (
                                            <TableRow key={res.id} className="group hover:bg-muted/30 transition-colors">
                                                <TableCell>
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                                                            {res.customerName.charAt(0)}
                                                        </div>
                                                        <div>
                                                            <p className="font-medium text-foreground">{res.customerName}</p>
                                                            <p className="text-xs text-muted-foreground">{res.customerPhone || 'Sin teléfono'}</p>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="space-y-1">
                                                        <div className="flex items-center gap-2 text-sm">
                                                            <Calendar className="w-3 h-3 text-muted-foreground" />
                                                            {format(new Date(res.date), "d 'de' MMMM", { locale: es })}
                                                        </div>
                                                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                                            <Clock className="w-3 h-3" />
                                                            {res.time}
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="text-sm text-muted-foreground">
                                                        {res.cancelledAt ? (
                                                            format(new Date(res.cancelledAt), "dd/MM/yyyy HH:mm")
                                                        ) : 'Desconocido'}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="max-w-[300px]">
                                                    <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 mb-2">
                                                        Cancelada
                                                    </Badge>
                                                    <p className="text-sm border-l-2 border-destructive/30 pl-3 italic text-muted-foreground">
                                                        "{res.cancellationReason || 'Sin motivo especificado'}"
                                                    </p>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AdminLayout>
    );
};

export default withRestaurantAuth(CancellationReasonsPage);
