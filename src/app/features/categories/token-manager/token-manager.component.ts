import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzMessageService } from 'ng-zorro-antd/message';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-token-manager',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    NzCardModule,
    NzInputModule,
    NzButtonModule
  ],
  template: `
    <nz-card nzTitle="JWT Token Yönetimi" [nzExtra]="extraTemplate">
      <div style="margin-bottom: 16px;">
        <label style="display: block; margin-bottom: 8px; font-weight: 500;">
          JWT Token:
        </label>
        <textarea
          nz-input
          [(ngModel)]="token"
          placeholder="Bearer token'ınızı buraya yapıştırın"
          [nzAutosize]="{ minRows: 3, maxRows: 6 }"
          style="font-family: monospace; font-size: 12px;">
        </textarea>
      </div>
      <div style="display: flex; gap: 8px;">
        <button 
          nz-button 
          nzType="primary"
          (click)="saveToken()"
          [disabled]="!token || token.trim().length === 0">
          Token'ı Kaydet
        </button>
        <button 
          nz-button 
          nzDanger
          (click)="clearToken()">
          Token'ı Temizle
        </button>
      </div>
      <div *ngIf="currentToken" style="margin-top: 16px; padding: 12px; background: #f0f0f0; border-radius: 4px;">
        <strong>Mevcut Token:</strong>
        <div style="font-family: monospace; font-size: 11px; word-break: break-all; margin-top: 8px;">
          {{ currentToken.substring(0, 50) }}...
        </div>
      </div>
    </nz-card>

    <ng-template #extraTemplate>
      <span [style.color]="isAuthenticated ? '#52c41a' : '#ff4d4f'">
        {{ isAuthenticated ? '✓ Authenticated' : '✗ Not Authenticated' }}
      </span>
    </ng-template>
  `,
  styles: [`
    :host {
      display: block;
      margin-bottom: 24px;
    }
  `]
})
export class TokenManagerComponent {
  token: string = '';
  currentToken: string | null = null;
  isAuthenticated: boolean = false;

  constructor(
    private authService: AuthService,
    private message: NzMessageService
  ) {
    this.updateStatus();
  }

  saveToken(): void {
    if (this.token && this.token.trim().length > 0) {
      this.authService.setToken(this.token.trim());
      this.message.success('Token başarıyla kaydedildi!');
      this.token = '';
      this.updateStatus();
    }
  }

  clearToken(): void {
    this.authService.removeToken();
    this.message.info('Token temizlendi');
    this.token = '';
    this.updateStatus();
  }

  updateStatus(): void {
    this.currentToken = this.authService.getToken();
    this.isAuthenticated = this.authService.isAuthenticated();
  }
}
