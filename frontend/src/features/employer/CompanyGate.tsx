import "../../i18n";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button";
import { useCompany } from "../companies/useCompany";
import { employerApi } from "./api";
import "./employer.css";

export const employerJobsKey = ["employer", "jobs"];

// GET /jobs/mine answers 404 without an active company, and GET /jobs/:id/applications
// 403 for a job the user does not own. The browser prints every failed request as a red
// console error, so employer screens ask GET /companies/me first (200 with the company
// or null) and only then load employer data.

/** Renders the employer screen only for a user with an active company. */
export function CompanyGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation("employer");
  const company = useCompany();
  if (company.isPending)
    return (
      <section className="employer-page" aria-busy="true">
        <p role="status">{t("loading")}</p>
      </section>
    );
  if (company.isError)
    return (
      <section className="employer-page">
        <h1>{t("title")}</h1>
        <p role="alert">{t("loadError")}</p>
        <div className="employer-actions">
          <Button onClick={() => void company.refetch()}>{t("retry")}</Button>
        </div>
      </section>
    );
  if (!company.data)
    return (
      <section className="employer-page" data-testid="company-required">
        <h1>{t("title")}</h1>
        <p>{t("companyRequired")}</p>
        <div className="employer-actions">
          <Link className="button" to="/company">
            {t("company:createCta")}
          </Link>
        </div>
      </section>
    );
  return children;
}

/** Renders the screen of job :id only when the user's company owns that job. */
export function OwnedJobGate({ children }: { children: ReactNode }) {
  return (
    <CompanyGate>
      <OwnedJob>{children}</OwnedJob>
    </CompanyGate>
  );
}

function OwnedJob({ children }: { children: ReactNode }) {
  const { t } = useTranslation("employer");
  const { id } = useParams();
  const jobs = useQuery({
    queryKey: employerJobsKey,
    queryFn: ({ signal }) => employerApi.list(signal),
    retry: false,
  });
  if (jobs.isPending)
    return (
      <section className="employer-page" aria-busy="true">
        <p role="status">{t("loading")}</p>
      </section>
    );
  if (jobs.isError)
    return (
      <section className="employer-page">
        <h1>{t("title")}</h1>
        <p role="alert">{t("loadError")}</p>
        <div className="employer-actions">
          <Button onClick={() => void jobs.refetch()}>{t("retry")}</Button>
        </div>
      </section>
    );
  if (!jobs.data.some((job) => String(job.id) === id))
    return (
      <section className="employer-page" data-testid="job-not-owned">
        <h1>{t("notOwned")}</h1>
        <Link to="/employer/jobs">{t("back")}</Link>
      </section>
    );
  return children;
}
