import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { DatabaseService } from '../../database/database.service.js';
import { directoryListingSchema, type DirectoryListing } from './platform.schemas.js';

const directoryFile = z.object({ region: z.string(), listings: z.array(directoryListingSchema).max(500) });
const DIRECTORY_DIR = path.join(import.meta.dirname, 'directory');

/**
 * Marketplace directory: institutions listed from public facts on their official websites, before they join Taleem360.
 * Listings are Approved (visible) but unclaimed: no logins, no tenant data, and no Taleem360 contact form.
 * Each listing is imported once (directory_imports), so Superadmin edits, claims and deletions are never undone.
 */
@Injectable()
export class DirectoryService implements OnModuleInit {
  private readonly logger = new Logger(DirectoryService.name);

  constructor(private readonly db: DatabaseService) {}

  async onModuleInit() {
    await this.importFromEnv();
  }

  /** DIRECTORY_SEED=abbottabad[,other] imports src/modules/platform/directory/<name>.json at start. */
  async importFromEnv() {
    const names = (process.env.DIRECTORY_SEED || '').split(',').map((n) => n.trim()).filter(Boolean);
    for (const name of names) {
      if (!/^[a-z0-9-]+$/.test(name)) {
        this.logger.warn(`Ignoring directory "${name}": use lowercase letters, digits and hyphens.`);
        continue;
      }
      const file = path.join(DIRECTORY_DIR, `${name}.json`);
      if (!fs.existsSync(file)) {
        this.logger.warn(`Directory "${name}" not found.`);
        continue;
      }
      const { region, listings } = directoryFile.parse(JSON.parse(fs.readFileSync(file, 'utf8')));
      const added = await this.importListings(listings);
      if (added) this.logger.log(`Directory ${region}: added ${added} of ${listings.length} listings.`);
    }
  }

  /** Returns how many listings were added. A listing imported before, or whose slug is taken, is skipped. */
  async importListings(listings: DirectoryListing[]): Promise<number> {
    return await this.db.tx(async () => {
      let added = 0;
      for (const l of listings) {
        if (await this.db.get('SELECT 1 FROM directory_imports WHERE slug = ?', l.slug)) continue;
        await this.db.insert('directory_imports', { slug: l.slug, source_url: l.source_url });
        if (await this.db.get('SELECT 1 FROM schools WHERE slug = ?', l.slug)) continue;
        const id = await this.db.insert('schools', {
          slug: l.slug,
          name: l.name,
          short_name: l.short_name || null,
          type: l.type,
          city: l.city,
          province: l.province || null,
          address: l.address || null,
          phone: l.phone || null,
          email: l.email || null,
          website: l.website,
          tagline: l.tagline || null,
          description: l.description || null,
          affiliation: l.affiliation || null,
          established: l.established || null,
          levels: l.levels || null,
          logo_color: l.logo_color,
          logo_url: l.logo_url || null,
          cover_image_url: l.cover_image_url || null,
          gallery: l.gallery.length ? JSON.stringify(l.gallery) : null,
          source_url: l.source_url,
          is_claimed: 0,
          status: 'Approved',
          approved_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
        });
        await this.db.audit(null, 'directory-import', 'schools', id, { name: l.name, city: l.city, source: l.source_url });
        added++;
      }
      return added;
    });
  }
}
