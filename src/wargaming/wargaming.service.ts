import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

interface WgLoginParams {
  status: string;
  access_token: string;
  account_id: string;
  nickname: string;
  [key: string]: any;
}

@Injectable()
export class WargamingService {
  private readonly applicationId: string;
  private readonly redirectUri: string;
  private readonly authUrl: string;
  private readonly profileUrl: string;
  private readonly accountListUrl: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.applicationId =
      this.configService.getOrThrow<string>('WG_APPLICATION_ID');
    this.redirectUri = this.configService.getOrThrow<string>('WG_REDIRECT_URI');
    this.authUrl =
      this.configService.get<string>('WG_AUTH_URL') ??
      'https://api.worldoftanks.eu/wot/auth/login/';
    this.profileUrl =
      this.configService.get<string>('WG_PROFILE_URL') ??
      'https://api.worldoftanks.eu/wot/account/info/';
    // https://api.worldoftanks.eu/wot/account/info/?application_id=68a815876bf7956844b46f951a019347
    this.accountListUrl =
      this.configService.get<string>('WG_ACCOUNT_LIST_URL') ??
      `https://api.worldoftanks.eu/wot/account/list/?${this.applicationId}`;
  }

  buildLoginUrl(): string {
    const url = new URL(this.authUrl);

    url.searchParams.set('application_id', this.applicationId);
    url.searchParams.set('redirect_uri', this.redirectUri);

    return url.toString();
  }

  async getProfileByToken(accessToken: string, accountId: string) {
    const url = new URL(this.profileUrl);

    url.searchParams.set('application_id', this.applicationId);
    url.searchParams.set('account_id', accountId);
    url.searchParams.set('access_token', accessToken);
    url.searchParams.set('fields', 'account_id,nickname');

    const response$ = this.httpService.get(url.toString());
    const { data } = await firstValueFrom(response$);

    if (data.status !== 'ok') {
      throw new Error('Failed to fetch WG profile');
    }

    const [profile] = Object.values<any>(data.data);

    return {
      accountId: profile.account_id,
      nickname: profile.nickname,
    };
  }

  async findAccountByNickname(nickname: string) {
    const url = new URL(this.accountListUrl);

    url.searchParams.set('application_id', this.applicationId);
    url.searchParams.set('search', nickname);
    url.searchParams.set('type', 'exact');

    const response$ = this.httpService.get(url.toString());
    const { data } = await firstValueFrom(response$);

    if (
      data.status !== 'ok' ||
      !Array.isArray(data.data) ||
      data.data.length === 0
    ) {
      throw new Error('Wargaming account not found');
    }

    const account = data.data[0];

    return {
      accountId: account.account_id,
      nickname: account.nickname,
    };
  }

  /**
   * Метод для обробки query з callback'а WG (схема може трохи відрізнятися залежно від протоколу).
   */
  async handleCallback(params: WgLoginParams) {
    if (params.status !== 'ok' || !params.access_token) {
      throw new Error('Invalid Wargaming callback');
    }

    const profile = await this.getProfileByToken(
      params.access_token,
      params.account_id,
    );
    return profile;
  }
}
