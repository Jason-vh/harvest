# Running Harvest on a server

We ran Harvest on a small [exe.dev](https://exe.dev) VM. It put the app behind a sign-in and provided the HTTPS address the iPhone camera needs. Anywhere else, you need to provide both yourself.

The service file assumes a user called `exedev`, so change the user and paths if yours differ.

1. Install Node 24 at `/usr/local/bin/node`.
2. Run `npm run build` and copy the contents of `.output` to `/home/exedev/harvest`.
3. Copy `deploy/harvest.service` to `/etc/systemd/system/`.
4. Copy `deploy/harvest-key` to `/usr/local/sbin/`.
5. Start it, then add your OpenAI key at the hidden prompt:

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now harvest
sudo harvest-key openai
```

The app listens on port 8000. The key is stored in `/etc/harvest.env`, which only root can read.

## Keeping past scans

By default, scans are gone when you reload the page. To keep the last 20 for debugging, copy `deploy/history.conf` to `/etc/systemd/system/harvest.service.d/`, then run `daemon-reload` and restart the service.

Photos and model replies are then saved in `/var/lib/harvest/history.sqlite`, including failed scans. The limit is shared by everyone using the server, and the oldest scan is deleted first.

Each browser sees only its own scans, under **Scan history**, and can delete them there. Clearing cookies hides them from the browser but leaves them on the server.
