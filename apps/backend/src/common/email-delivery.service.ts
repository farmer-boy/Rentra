import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

export type TransactionalEmail = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
};

@Injectable()
export class EmailDeliveryService {
  private readonly logger = new Logger(EmailDeliveryService.name);

  async send(message: TransactionalEmail) {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
    const senderName = process.env.BREVO_SENDER_NAME?.trim() || 'Rentra';

    if (!apiKey || !senderEmail) {
      throw new ServiceUnavailableException(
        'Email delivery is not configured. Set the Brevo API key and verified sender.',
      );
    }

    const payload = {
      sender: { email: senderEmail, name: senderName },
      to: [{ email: message.to }],
      subject: message.subject,
      htmlContent: message.html,
      ...(message.text ? { textContent: message.text } : {}),
      ...(message.replyTo ? { replyTo: { email: message.replyTo } } : {}),
    };

    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10_000),
      });

      if (!response.ok) {
        const providerResponse = await response.text();
        const safeProviderResponse = providerResponse
          .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
          .replaceAll(apiKey, '[redacted]')
          .slice(0, 500);
        this.logger.error(
          `Brevo email request failed with HTTP ${response.status}: ${safeProviderResponse}`,
        );
        throw new ServiceUnavailableException(
          'Email delivery failed. Check the Brevo API key and verified sender configuration.',
        );
      }
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      this.logger.error(
        'Brevo email request could not be completed',
        error instanceof Error ? error.message : undefined,
      );
      throw new ServiceUnavailableException(
        'Email delivery is temporarily unavailable. Please try again shortly.',
      );
    }
  }
}
