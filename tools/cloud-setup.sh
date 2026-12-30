#!/bin/bash
# Run once in Google Cloud Shell by the owner of the Firebase project. It lets this GitHub repository, and only its main
# branch, publish the website and database rules. No password or key is created: GitHub proves who it is each time.
set -euo pipefail
P=bees-subtly-sweet; N=477704829108; REPO=1348459157; SA=website-publisher@$P.iam.gserviceaccount.com
say() { echo; echo "== $1"; }
say "Checking your access"; gcloud projects describe $P --format='value(projectId)'
say "Turning on the services this needs"
gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com cloudresourcemanager.googleapis.com firebaserules.googleapis.com --project $P
say "Creating the publisher"
gcloud iam service-accounts describe $SA --project $P >/dev/null 2>&1 || { gcloud iam service-accounts create website-publisher --display-name "Website publisher (GitHub)" --project $P; sleep 10; }
# It can publish the site and the rules. It has no role that reads orders or customers.
for r in firebasehosting.admin firebaserules.admin serviceusage.apiKeysViewer serviceusage.serviceUsageConsumer; do
  gcloud projects add-iam-policy-binding $P --member "serviceAccount:$SA" --role roles/$r --condition=None --quiet >/dev/null; echo "$r ok"; done
say "Trusting this repository's main branch"
gcloud iam workload-identity-pools describe github --location global --project $P >/dev/null 2>&1 || gcloud iam workload-identity-pools create github --location global --project $P --display-name GitHub
gcloud iam workload-identity-pools providers describe repo --workload-identity-pool github --location global --project $P >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools providers create-oidc repo --workload-identity-pool github --location global --project $P \
  --issuer-uri https://token.actions.githubusercontent.com --attribute-mapping "google.subject=assertion.sub,attribute.repository_id=assertion.repository_id" \
  --attribute-condition "assertion.repository_id == '$REPO' && assertion.ref == 'refs/heads/main'"
gcloud iam service-accounts add-iam-policy-binding $SA --project $P --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$N/locations/global/workloadIdentityPools/github/attribute.repository_id/$REPO" --quiet >/dev/null
echo; echo "ALL DONE. You can close this window and tell Claude it's done."
