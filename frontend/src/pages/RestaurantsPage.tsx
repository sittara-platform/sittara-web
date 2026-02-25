import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import SearchFilters from '@/components/SearchFilters';
import RestaurantCard from '@/components/RestaurantCard';
import { useRestaurants } from '@/hooks/useData';
import { ChevronDown, ChevronUp } from 'lucide-react';

const RestaurantsPage = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZone, setSelectedZone] = useState('Todos');
  const [selectedCuisine, setSelectedCuisine] = useState('Todos');
  const [showAvailableOnly, setShowAvailableOnly] = useState(false);
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());

  // Fetch restaurants from API with filters
  const { data: restaurants = [], isLoading } = useRestaurants({
    search: searchQuery || undefined,
    zone: selectedZone !== 'Todos' ? selectedZone : undefined,
    cuisine: selectedCuisine !== 'Todos' ? selectedCuisine : undefined,
    isOpen: showAvailableOnly ? true : undefined,
  });

  // Group restaurants by cuisine type
  const groupedByCuisine = useMemo(() => {
    const groups: Record<string, typeof restaurants> = {};
    restaurants.forEach((r) => {
      const cuisine = r.cuisine || 'Otros';
      if (!groups[cuisine]) groups[cuisine] = [];
      groups[cuisine].push(r);
    });
    // Sort categories alphabetically
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [restaurants]);

  const toggleCategory = (category: string) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  };

  // Only group when no specific cuisine is selected and there's no active search
  const showGrouped = selectedCuisine === 'Todos';

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="pt-28 pb-20">
        <div className="container mx-auto px-4">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <h1 className="font-display text-3xl md:text-4xl font-bold mb-2">
              Restaurantes en Mérida
            </h1>
            <p className="text-muted-foreground">
              Encuentra el lugar perfecto para tu próxima experiencia gastronómica
            </p>
          </motion.div>

          {/* Filters */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <SearchFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedZone={selectedZone}
              onZoneChange={setSelectedZone}
              selectedCuisine={selectedCuisine}
              onCuisineChange={setSelectedCuisine}
              showAvailableOnly={showAvailableOnly}
              onAvailableChange={setShowAvailableOnly}
            />
          </motion.div>

          {/* Results Count */}
          <div className="mb-6">
            <p className="text-muted-foreground">
              {isLoading ? 'Cargando...' : `${restaurants.length} restaurante${restaurants.length !== 1 ? 's' : ''} encontrado${restaurants.length !== 1 ? 's' : ''}`}
            </p>
          </div>

          {/* Restaurant listing */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="bg-card rounded-2xl overflow-hidden shadow-card animate-pulse">
                  <div className="h-52 bg-muted" />
                  <div className="p-5 space-y-3">
                    <div className="h-6 bg-muted rounded w-3/4" />
                    <div className="h-4 bg-muted rounded w-full" />
                    <div className="h-4 bg-muted rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : restaurants.length > 0 ? (
            showGrouped ? (
              // Grouped by cuisine
              <div className="space-y-12">
                {groupedByCuisine.map(([cuisine, group], categoryIndex) => {
                  const isCollapsed = collapsedCategories.has(cuisine);
                  return (
                    <motion.section
                      key={cuisine}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: categoryIndex * 0.08 }}
                    >
                      {/* Category header */}
                      <button
                        onClick={() => toggleCategory(cuisine)}
                        className="w-full flex items-center justify-between mb-6 group"
                      >
                        <div className="flex items-center gap-4">
                          <div className="h-px flex-1 w-8 bg-border" />
                          <div className="flex items-center gap-3">
                            <span className="text-2xl">
                              {cuisine === 'Yucateca' ? '🌮' :
                                cuisine === 'Mexicana' ? '🌮' :
                                  cuisine === 'Mariscos' ? '🦞' :
                                    cuisine === 'Italiana' ? '🍝' :
                                      cuisine === 'Japonesa' ? '🍱' :
                                        cuisine === 'Fusión' ? '🌟' :
                                          cuisine === 'Continental' ? '🍽️' :
                                            cuisine === 'Francesa' ? '🥐' :
                                              cuisine === 'China' ? '🥡' :
                                                cuisine === 'Americana' ? '🍔' : '🍴'}
                            </span>
                            <h2 className="font-display text-2xl font-bold group-hover:text-primary transition-colors">
                              {cuisine}
                            </h2>
                            <span className="text-sm text-muted-foreground font-normal">
                              ({group.length} {group.length === 1 ? 'restaurante' : 'restaurantes'})
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground hidden md:block">
                            {isCollapsed ? 'Mostrar' : 'Colapsar'}
                          </span>
                          {isCollapsed ? (
                            <ChevronDown className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                          ) : (
                            <ChevronUp className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                          )}
                        </div>
                      </button>

                      {/* Restaurant cards */}
                      {!isCollapsed && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                        >
                          {group.map((restaurant, index) => (
                            <RestaurantCard key={restaurant.id} restaurant={restaurant} index={index} />
                          ))}
                        </motion.div>
                      )}
                    </motion.section>
                  );
                })}
              </div>
            ) : (
              // Flat list when a specific cuisine is selected
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {restaurants.map((restaurant, index) => (
                  <RestaurantCard key={restaurant.id} restaurant={restaurant} index={index} />
                ))}
              </div>
            )
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-20"
            >
              <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-muted flex items-center justify-center">
                <span className="text-4xl">🍽️</span>
              </div>
              <h3 className="font-display text-xl font-semibold mb-2">No se encontraron restaurantes</h3>
              <p className="text-muted-foreground">
                Intenta ajustar los filtros o buscar con otros términos
              </p>
            </motion.div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default RestaurantsPage;
