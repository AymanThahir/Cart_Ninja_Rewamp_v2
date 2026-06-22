import { authenticate } from '../shopify.server';

/**
 * Uploads an image to the shop's Shopify Files and returns a servable CDN URL.
 * Flow: stagedUploadsCreate → POST file to the staged target → fileCreate →
 * poll the MediaImage until its image URL is ready.
 */
export const action = async ({ request }) => {
  if (request.method !== 'POST') {
    return Response.json({ success: false, error: 'Method not allowed' }, { status: 405 });
  }

  let admin;
  try {
    ({ admin } = await authenticate.admin(request));
  } catch (e) {
    return Response.json({ success: false, error: 'Authentication failed' }, { status: 401 });
  }

  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!file || typeof file === 'string') {
      return Response.json({ success: false, error: 'No file provided' }, { status: 400 });
    }
    const filename = file.name || 'upload.png';
    const mimeType = file.type || 'image/png';
    const fileSize = String(file.size || 0);

    if (!mimeType.startsWith('image/')) {
      return Response.json({ success: false, error: 'Only image files are allowed' }, { status: 400 });
    }

    // 1) Ask Shopify for a staged upload target.
    const stagedRes = await admin.graphql(
      `#graphql
      mutation stagedUploadsCreate($input: [StagedUploadInput!]!) {
        stagedUploadsCreate(input: $input) {
          stagedTargets { url resourceUrl parameters { name value } }
          userErrors { field message }
        }
      }`,
      {
        variables: {
          input: [{ filename, mimeType, resource: 'FILE', httpMethod: 'POST', fileSize }],
        },
      }
    ).then((r) => r.json());

    const staged = stagedRes?.data?.stagedUploadsCreate;
    if (staged?.userErrors?.length) {
      return Response.json({ success: false, error: staged.userErrors[0].message }, { status: 400 });
    }
    const target = staged?.stagedTargets?.[0];
    if (!target) {
      return Response.json({ success: false, error: 'Could not create upload target' }, { status: 500 });
    }

    // 2) POST the file bytes to the staged target.
    const uploadForm = new FormData();
    for (const p of target.parameters) uploadForm.append(p.name, p.value);
    uploadForm.append('file', file, filename);
    const uploadResp = await fetch(target.url, { method: 'POST', body: uploadForm });
    if (!uploadResp.ok) {
      return Response.json({ success: false, error: `Upload failed (${uploadResp.status})` }, { status: 502 });
    }

    // 3) Register the file in Shopify Files.
    const createRes = await admin.graphql(
      `#graphql
      mutation fileCreate($files: [FileCreateInput!]!) {
        fileCreate(files: $files) {
          files { id fileStatus ... on MediaImage { image { url } } }
          userErrors { field message }
        }
      }`,
      {
        variables: {
          files: [{ originalSource: target.resourceUrl, contentType: 'IMAGE' }],
        },
      }
    ).then((r) => r.json());

    const created = createRes?.data?.fileCreate;
    if (created?.userErrors?.length) {
      return Response.json({ success: false, error: created.userErrors[0].message }, { status: 400 });
    }
    const fileNode = created?.files?.[0];
    let url = fileNode?.image?.url || null;

    // 4) Image processing may be async — poll the node until the URL appears.
    if (!url && fileNode?.id) {
      for (let i = 0; i < 8 && !url; i++) {
        await new Promise((r) => setTimeout(r, 700));
        const pollRes = await admin.graphql(
          `#graphql
          query getFile($id: ID!) {
            node(id: $id) { ... on MediaImage { image { url } fileStatus } }
          }`,
          { variables: { id: fileNode.id } }
        ).then((r) => r.json());
        url = pollRes?.data?.node?.image?.url || null;
      }
    }

    if (!url) {
      return Response.json({ success: false, error: 'Image uploaded but URL not ready yet. Try again in a moment.' }, { status: 202 });
    }

    return Response.json({ success: true, url });
  } catch (e) {
    return Response.json({ success: false, error: e.message || 'Upload error' }, { status: 500 });
  }
};
