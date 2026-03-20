import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Instagram, Facebook } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="bg-zinc-950 text-white">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <img src="/sittara-logo.jpg" alt="Sittara" className="w-10 h-10 rounded-full object-cover" />
              <span className="font-display text-xl font-semibold">Sittara</span>
            </div>
            <p className="text-primary-foreground/105 mb-4 max-w-md">
              La mejor experiencia para reservar tu mesa para la ocuasión en los restaurantes de Mérida, Yucatán.
            </p>|
            <div className="flex gap-4">
              <a href="#" className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors">
                <Instagram className="h-5 w-5" />
              </a>
              <a href="#" className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors">
                <Facebook className="h-5 w-5" />
              </a>
            </div>
          </div>

          {/* Links */}
          <div>
            <h4 className="font-display font-semibold mb-4">Enlaces</h4>
            <ul className="space-y-2 text-white/80">
              <li><Link to="/restaurantes" className="hover:text-white transition-colors">Restaurantes</Link></li>
              <li><Link to="/ofertas" className="hover:text-white transition-colors">Ofertas</Link></li>
              <li><Link to="/mis-reservas" className="hover:text-white transition-colors">Mis Reservas</Link></li>
              <li><Link to="/ayuda" className="hover:text-white transition-colors">Ayuda</Link></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-display font-semibold mb-4">Contacto</h4>
            <ul className="space-y-3 text-white/80">
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                Mérida, Yucatán
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4" />
                +52 999 38 75 699
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                canulcua@gmail.com
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/20 text-center text-white/60 text-sm">
          <p>© 2026 Sittara. Todos los derechos reservados para moreno.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
