import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Footer } from '@atlasng/design-system/footer';
import { SOCIAL_MEDIA_IDS } from '../../navigation';
import { injectOpenPrivacyPreferences } from '../../privacy-preferences';

/**
 * Website footer. The app shell renders it below most pages, and the knowledge graph explorer table view renders it
 * at the end of its own scroll area.
 */
@Component({
  selector: 'wpp-site-footer',
  imports: [Footer],
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.scss',
})
export class SiteFooter {
  /** Navigates to the privacy policy */
  private readonly router = inject(Router);

  /** Social media buttons */
  protected readonly socials = [...SOCIAL_MEDIA_IDS];

  /** Opens the cookie preferences dialog */
  protected readonly openPrivacyPreferences = injectOpenPrivacyPreferences();

  /** Navigates to the privacy policy page */
  openPrivacyPolicy(): void {
    void this.router.navigate(['/privacy-policy']);
  }
}
